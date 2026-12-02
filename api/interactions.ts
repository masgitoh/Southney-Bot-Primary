import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  discordFetch,
  loadGuildState,
  parseHexColorInt,
  readRawBody,
  sanitizeHttpUrl,
  saveGuildState,
  tryLoadGuildState,
  verifyDiscordSignature,
  type DiscordStateData,
} from './_lib/discordRest.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

interface InteractionOption {
  name: string;
  type: number;
  value?: string | number | boolean;
  options?: InteractionOption[];
}

interface DiscordInteraction {
  type: number;
  guild_id?: string;
  channel_id?: string;
  member?: {
    permissions?: string;
    user?: { id: string; username: string };
  };
  user?: { id: string; username: string };
  data?: {
    name: string;
    options?: InteractionOption[];
    resolved?: {
      users?: Record<string, { id: string; username: string }>;
    };
  };
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function getOption(options: InteractionOption[] | undefined, name: string): InteractionOption | undefined {
  return options?.find((o) => o.name === name);
}

function getStringOpt(options: InteractionOption[] | undefined, name: string): string | undefined {
  const opt = getOption(options, name);
  return typeof opt?.value === 'string' ? opt.value : undefined;
}

function getNumberOpt(options: InteractionOption[] | undefined, name: string): number | undefined {
  const opt = getOption(options, name);
  return typeof opt?.value === 'number' ? opt.value : undefined;
}

function getBooleanOpt(options: InteractionOption[] | undefined, name: string): boolean | undefined {
  const opt = getOption(options, name);
  return typeof opt?.value === 'boolean' ? opt.value : undefined;
}

function ephemeralReply(content: string) {
  return {
    type: 4,
    data: {
      content,
      flags: 64,
    },
  };
}

async function sendModLog(
  guildId: string,
  action: string,
  targetLabel: string,
  moderatorName: string,
  reason: string,
  color: number,
  preloadedState?: DiscordStateData | null
): Promise<void> {
  const state = preloadedState !== undefined ? preloadedState : await tryLoadGuildState(guildId);
  if (!state?.modLogEnabled || !state.modLogChannelId) return;

  await discordFetch(`/channels/${state.modLogChannelId}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      embeds: [
        {
          color,
          title: `Log Moderasi · ${action}`,
          fields: [
            { name: 'Target', value: targetLabel, inline: true },
            { name: 'Moderator', value: moderatorName, inline: true },
            { name: 'Alasan', value: reason || 'Tidak ada alasan', inline: false },
          ],
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  }).catch(() => {});
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const rawBody = await readRawBody(req);
  const signature = req.headers['x-signature-ed25519'] as string | undefined;
  const timestamp = req.headers['x-signature-timestamp'] as string | undefined;
  const publicKey = process.env.DISCORD_PUBLIC_KEY?.trim();

  if (!verifyDiscordSignature(rawBody, signature, timestamp, publicKey)) {
    res.statusCode = 401;
    res.end('Invalid request signature');
    return;
  }

  let interaction: DiscordInteraction;
  try {
    interaction = JSON.parse(rawBody.toString('utf8')) as DiscordInteraction;
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON payload' });
    return;
  }

  // Discord PING verification
  if (interaction.type === 1) {
    sendJson(res, 200, { type: 1 });
    return;
  }

  // Application Command
  if (interaction.type !== 2 || !interaction.data) {
    sendJson(res, 400, { error: 'Unsupported interaction type' });
    return;
  }

  const guildId = interaction.guild_id;
  if (!guildId) {
    sendJson(res, 200, ephemeralReply('Command ini hanya dapat digunakan di dalam server Discord.'));
    return;
  }

  const commandName = interaction.data.name;
  const topOptions = interaction.data.options ?? [];
  const resolvedUsers = interaction.data.resolved?.users ?? {};
  const moderator = interaction.member?.user ?? interaction.user ?? { id: '0', username: 'Moderator' };

  const requiredBitMap: Record<string, bigint> = {
    ban: 1n << 2n,
    kick: 1n << 1n,
    timeout: 1n << 40n,
    untimeout: 1n << 40n,
    warn: 1n << 40n,
    warnings: 1n << 40n,
    purge: 1n << 13n,
    say: 1n << 13n,
    'avatar-log': 1n << 5n,
    'mod-log': 1n << 5n,
  };
  const requiredBit = requiredBitMap[commandName];
  if (requiredBit !== undefined) {
    const rawPerm = interaction.member?.permissions ?? '0';
    const permVal = /^\d+$/.test(rawPerm) ? BigInt(rawPerm) : 0n;
    const isAdmin = (permVal & (1n << 3n)) !== 0n;
    if (!isAdmin && (permVal & requiredBit) === 0n) {
      sendJson(res, 200, ephemeralReply('Anda tidak memiliki izin untuk menjalankan command ini.'));
      return;
    }
  }

  try {
    if (commandName === 'avatar-log') {
      const sub = topOptions[0];
      const subOpts = sub?.options ?? [];
      const { stateChannelId, state, lastMessageId } = await loadGuildState(guildId);

      if (sub?.name === 'set') {
        const channelId = getStringOpt(subOpts, 'channel');
        if (!channelId) {
          sendJson(res, 200, ephemeralReply('Channel tidak valid.'));
          return;
        }
        state.avatarLogEnabled = true;
        state.avatarLogChannelId = channelId;
        state.logGlobalAvatar = getBooleanOpt(subOpts, 'log_global') ?? true;
        state.logServerAvatar = getBooleanOpt(subOpts, 'log_server') ?? true;
        await saveGuildState(stateChannelId, state, lastMessageId);

        sendJson(
          res,
          200,
          ephemeralReply(
            `Avatar log aktif di <#${channelId}> (Global: ${state.logGlobalAvatar ? 'Ya' : 'Tidak'}, Server: ${state.logServerAvatar ? 'Ya' : 'Tidak'}).`
          )
        );
        return;
      }

      if (sub?.name === 'status') {
        sendJson(
          res,
          200,
          ephemeralReply(
            `Status Avatar Log: **${state.avatarLogEnabled ? 'Aktif' : 'Nonaktif'}**\nChannel: ${state.avatarLogChannelId ? `<#${state.avatarLogChannelId}>` : 'Belum diatur'}\nGlobal: ${state.logGlobalAvatar ? 'Ya' : 'Tidak'} | Server: ${state.logServerAvatar ? 'Ya' : 'Tidak'}`
          )
        );
        return;
      }

      if (sub?.name === 'disable') {
        state.avatarLogEnabled = false;
        await saveGuildState(stateChannelId, state, lastMessageId);
        sendJson(res, 200, ephemeralReply('Avatar log dinonaktifkan.'));
        return;
      }
    }

    if (commandName === 'mod-log') {
      const sub = topOptions[0];
      const subOpts = sub?.options ?? [];
      const { stateChannelId, state, lastMessageId } = await loadGuildState(guildId);

      if (sub?.name === 'set') {
        const channelId = getStringOpt(subOpts, 'channel');
        if (!channelId) {
          sendJson(res, 200, ephemeralReply('Channel tidak valid.'));
          return;
        }
        state.modLogEnabled = true;
        state.modLogChannelId = channelId;
        await saveGuildState(stateChannelId, state, lastMessageId);
        sendJson(res, 200, ephemeralReply(`Channel log moderasi diatur ke <#${channelId}>.`));
        return;
      }

      if (sub?.name === 'status') {
        sendJson(
          res,
          200,
          ephemeralReply(
            `Status Mod Log: **${state.modLogEnabled ? 'Aktif' : 'Nonaktif'}** · Channel: ${state.modLogChannelId ? `<#${state.modLogChannelId}>` : 'Belum diatur'}`
          )
        );
        return;
      }

      if (sub?.name === 'disable') {
        state.modLogEnabled = false;
        await saveGuildState(stateChannelId, state, lastMessageId);
        sendJson(res, 200, ephemeralReply('Log moderasi dinonaktifkan.'));
        return;
      }
    }

    if (commandName === 'say') {
      const sub = topOptions[0];
      const subOpts = sub?.options ?? [];
      const targetChannelId = getStringOpt(subOpts, 'channel') ?? interaction.channel_id;
      if (!targetChannelId) {
        sendJson(res, 200, ephemeralReply('Channel tujuan tidak ditemukan.'));
        return;
      }

      if (sub?.name === 'text') {
        const content = (getStringOpt(subOpts, 'pesan') ?? '').slice(0, 2000);
        await discordFetch(`/channels/${targetChannelId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content }),
        });
        sendJson(res, 200, ephemeralReply(`Pesan teks terkirim ke <#${targetChannelId}>.`));
        return;
      }

      if (sub?.name === 'embed') {
        const title = (getStringOpt(subOpts, 'judul') ?? '').slice(0, 256);
        const description = (getStringOpt(subOpts, 'deskripsi') ?? '').slice(0, 4096);
        const color = parseHexColorInt(getStringOpt(subOpts, 'warna'));
        const author = getStringOpt(subOpts, 'author');
        const footer = getStringOpt(subOpts, 'footer');
        const image = sanitizeHttpUrl(getStringOpt(subOpts, 'gambar'));
        const thumbnail = sanitizeHttpUrl(getStringOpt(subOpts, 'thumbnail'));
        const outer = getStringOpt(subOpts, 'pesan_luar');

        const embed: Record<string, unknown> = {
          title,
          description,
          color,
          timestamp: new Date().toISOString(),
        };
        if (author) embed.author = { name: author.slice(0, 256) };
        if (footer) embed.footer = { text: footer.slice(0, 2048) };
        if (image) embed.image = { url: image };
        if (thumbnail) embed.thumbnail = { url: thumbnail };

        await discordFetch(`/channels/${targetChannelId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            ...(outer ? { content: outer.slice(0, 2000) } : {}),
            embeds: [embed],
          }),
        });
        sendJson(res, 200, ephemeralReply(`Embed berhasil dikirim ke <#${targetChannelId}>.`));
        return;
      }
    }

    if (commandName === 'ban') {
      const targetId = getStringOpt(topOptions, 'member') ?? '';
      const targetName = resolvedUsers[targetId]?.username ?? targetId;
      const reason = getStringOpt(topOptions, 'alasan') ?? 'Melanggar peraturan server';
      const deleteDays = getNumberOpt(topOptions, 'hapus_hari') ?? 0;

      const [, preState] = await Promise.all([
        discordFetch(`/guilds/${guildId}/bans/${targetId}`, {
          method: 'PUT',
          headers: { 'X-Audit-Log-Reason': encodeURIComponent(`${reason} (oleh ${moderator.username})`) },
          body: JSON.stringify({ delete_message_seconds: deleteDays * 86400 }),
        }),
        tryLoadGuildState(guildId),
      ]);

      await sendModLog(guildId, 'BAN', `${targetName} (<@${targetId}>)`, moderator.username, reason, 0xdc2626, preState);
      sendJson(res, 200, ephemeralReply(`**${targetName}** telah di-ban. Alasan: ${reason}`));
      return;
    }

    if (commandName === 'kick') {
      const targetId = getStringOpt(topOptions, 'member') ?? '';
      const targetName = resolvedUsers[targetId]?.username ?? targetId;
      const reason = getStringOpt(topOptions, 'alasan') ?? 'Melanggar peraturan server';

      const [, preState] = await Promise.all([
        discordFetch(`/guilds/${guildId}/members/${targetId}`, {
          method: 'DELETE',
          headers: { 'X-Audit-Log-Reason': encodeURIComponent(`${reason} (oleh ${moderator.username})`) },
        }),
        tryLoadGuildState(guildId),
      ]);

      await sendModLog(guildId, 'KICK', `${targetName} (<@${targetId}>)`, moderator.username, reason, 0xdc2626, preState);
      sendJson(res, 200, ephemeralReply(`**${targetName}** telah di-kick.`));
      return;
    }

    if (commandName === 'timeout') {
      const targetId = getStringOpt(topOptions, 'member') ?? '';
      const targetName = resolvedUsers[targetId]?.username ?? targetId;
      const mins = getNumberOpt(topOptions, 'durasi_menit') ?? 10;
      const reason = getStringOpt(topOptions, 'alasan') ?? 'Pelanggaran tata tertib';
      const until = new Date(Date.now() + mins * 60_000).toISOString();

      const [, preState] = await Promise.all([
        discordFetch(`/guilds/${guildId}/members/${targetId}`, {
          method: 'PATCH',
          headers: { 'X-Audit-Log-Reason': encodeURIComponent(`${reason} (oleh ${moderator.username})`) },
          body: JSON.stringify({ communication_disabled_until: until }),
        }),
        tryLoadGuildState(guildId),
      ]);

      await sendModLog(
        guildId,
        `TIMEOUT (${mins}m)`,
        `${targetName} (<@${targetId}>)`,
        moderator.username,
        reason,
        0xea580c,
        preState
      );
      sendJson(res, 200, ephemeralReply(`**${targetName}** di-timeout selama **${mins} menit**.`));
      return;
    }

    if (commandName === 'untimeout') {
      const targetId = getStringOpt(topOptions, 'member') ?? '';
      const targetName = resolvedUsers[targetId]?.username ?? targetId;
      const reason = getStringOpt(topOptions, 'alasan') ?? 'Timeout dicabut';

      const [, preState] = await Promise.all([
        discordFetch(`/guilds/${guildId}/members/${targetId}`, {
          method: 'PATCH',
          headers: { 'X-Audit-Log-Reason': encodeURIComponent(`${reason} (oleh ${moderator.username})`) },
          body: JSON.stringify({ communication_disabled_until: null }),
        }),
        tryLoadGuildState(guildId),
      ]);

      await sendModLog(
        guildId,
        'UNTIMEOUT',
        `${targetName} (<@${targetId}>)`,
        moderator.username,
        reason,
        0x16a34a,
        preState
      );
      sendJson(res, 200, ephemeralReply(`Timeout **${targetName}** telah dicabut.`));
      return;
    }

    if (commandName === 'warn') {
      const targetId = getStringOpt(topOptions, 'member') ?? '';
      const targetName = resolvedUsers[targetId]?.username ?? targetId;
      const reason = getStringOpt(topOptions, 'alasan') ?? 'Peringatan moderator';

      const { stateChannelId, state, lastMessageId } = await loadGuildState(guildId);
      if (!state.warnings[targetId]) state.warnings[targetId] = [];
      state.warnings[targetId].unshift({
        reason,
        moderator: moderator.username,
        timestamp: new Date().toISOString(),
      });
      await saveGuildState(stateChannelId, state, lastMessageId);

      await sendModLog(
        guildId,
        `WARN (#${state.warnings[targetId].length})`,
        `${targetName} (<@${targetId}>)`,
        moderator.username,
        reason,
        0xd97706,
        state
      );
      sendJson(
        res,
        200,
        ephemeralReply(`**${targetName}** diberi peringatan ke-${state.warnings[targetId].length}: ${reason}`)
      );
      return;
    }

    if (commandName === 'warnings') {
      const targetId = getStringOpt(topOptions, 'member') ?? '';
      const targetName = resolvedUsers[targetId]?.username ?? targetId;
      const state = await tryLoadGuildState(guildId);
      const list = state?.warnings[targetId] ?? [];

      if (list.length === 0) {
        sendJson(res, 200, ephemeralReply(`**${targetName}** tidak memiliki riwayat peringatan.`));
        return;
      }

      const lines = list
        .slice(0, 10)
        .map((w, idx) => `${idx + 1}. ${w.reason} — oleh ${w.moderator}`)
        .join('\n');
      sendJson(res, 200, ephemeralReply(`Riwayat peringatan **${targetName}** (${list.length}):\n${lines}`));
      return;
    }

    if (commandName === 'purge') {
      const amount = Math.max(2, Math.min(100, getNumberOpt(topOptions, 'jumlah') ?? 10));
      const filterUserId = getStringOpt(topOptions, 'member');
      const channelId = interaction.channel_id;

      if (!channelId) {
        sendJson(res, 200, ephemeralReply('Channel tidak ditemukan.'));
        return;
      }

      const [msgs, preState] = await Promise.all([
        discordFetch<{ id: string; author: { id: string } }[]>(
          `/channels/${channelId}/messages?limit=${amount}`
        ),
        tryLoadGuildState(guildId),
      ]);
      const twoWeeksAgo = Date.now() - 14 * 86400 * 1000;
      const filteredIds = msgs
        .filter((m) => (!filterUserId || m.author.id === filterUserId))
        .filter((m) => {
          const createdMs = Number((BigInt(m.id) >> 22n) + 1420070400000n);
          return createdMs > twoWeeksAgo;
        })
        .map((m) => m.id);

      if (filteredIds.length >= 2) {
        await discordFetch(`/channels/${channelId}/messages/bulk-delete`, {
          method: 'POST',
          body: JSON.stringify({ messages: filteredIds.slice(0, 100) }),
        });
      } else if (filteredIds.length === 1) {
        await discordFetch(`/channels/${channelId}/messages/${filteredIds[0]}`, {
          method: 'DELETE',
        });
      }

      await sendModLog(
        guildId,
        `PURGE (${filteredIds.length})`,
        `<#${channelId}>`,
        moderator.username,
        'Pembersihan pesan massal',
        0x5865f2,
        preState
      );
      sendJson(res, 200, ephemeralReply(`Berhasil menghapus **${filteredIds.length}** pesan.`));
      return;
    }

    sendJson(res, 200, ephemeralReply(`Command /${commandName} belum dikenali.`));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses command.';
    sendJson(res, 200, ephemeralReply(`Gagal: ${msg}`));
  }
}
