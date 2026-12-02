import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  buildAvatarUrl,
  discordFetch,
  loadGuildState,
  saveGuildState,
  timingSafeTokenMatch,
} from '../_lib/discordRest.js';

interface GuildSummary {
  id: string;
  name: string;
}

interface GuildMemberItem {
  nick: string | null;
  avatar: string | null;
  user: {
    id: string;
    username: string;
    global_name?: string | null;
    avatar: string | null;
    discriminator: string;
    bot?: boolean;
  };
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const expectedSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const reqUrl = new URL(req.url ?? '/', 'http://localhost');
  const queryToken = reqUrl.searchParams.get('token') ?? undefined;

  if (!expectedSecret || !timingSafeTokenMatch(bearer ?? queryToken, expectedSecret)) {
    sendJson(res, 401, { error: 'Unauthorized: CRON_SECRET tidak cocok.' });
    return;
  }

  try {
    const guilds = await discordFetch<GuildSummary[]>('/users/@me/guilds');
    const summary: { guildId: string; guildName: string; postedChanges: number; initialized: boolean }[] = [];

    for (const guild of guilds) {
      const { stateChannelId, state, lastMessageId } = await loadGuildState(guild.id);
      if (!state.avatarLogEnabled || !state.avatarLogChannelId) {
        continue;
      }

      const members = await discordFetch<GuildMemberItem[]>(
        `/guilds/${guild.id}/members?limit=1000`
      );

      let changed = false;
      let postedChanges = 0;

      if (!state.initializedAvatars) {
        for (const m of members) {
          if (m.user.bot) continue;
          state.avatars[m.user.id] = `${m.user.avatar ?? ''}|${m.avatar ?? ''}`;
        }
        state.initializedAvatars = true;
        changed = true;
      } else {
        for (const m of members) {
          if (m.user.bot) continue;
          const prevCombined = state.avatars[m.user.id];
          const currGlobal = m.user.avatar ?? '';
          const currServer = m.avatar ?? '';
          const nextCombined = `${currGlobal}|${currServer}`;

          if (prevCombined === undefined) {
            state.avatars[m.user.id] = nextCombined;
            changed = true;
            continue;
          }

          if (prevCombined === nextCombined) continue;

          const [prevGlobal, prevServer] = prevCombined.split('|');
          const displayName = m.nick || m.user.global_name || m.user.username;

          if (state.logGlobalAvatar && prevGlobal !== currGlobal) {
            const oldUrl = buildAvatarUrl(m.user.id, prevGlobal || null, m.user.discriminator, undefined, null, 512);
            const newUrl = buildAvatarUrl(m.user.id, currGlobal || null, m.user.discriminator, undefined, null, 1024);

            await discordFetch(`/channels/${state.avatarLogChannelId}/messages`, {
              method: 'POST',
              body: JSON.stringify({
                embeds: [
                  {
                    color: 0x5865f2,
                    author: { name: `${m.user.username} (${displayName})`, icon_url: newUrl },
                    title: 'Foto Profil Member Diperbarui',
                    description: `<@${m.user.id}> baru saja mengganti foto profilnya.`,
                    thumbnail: { url: oldUrl },
                    image: { url: newUrl },
                    fields: [
                      { name: 'Tipe Perubahan', value: 'Avatar Global', inline: true },
                      { name: 'User ID', value: `\`${m.user.id}\``, inline: true },
                      {
                        name: 'Tautan Resolusi Penuh',
                        value: `[Foto Sebelumnya](${oldUrl}) · [Foto Baru](${newUrl})`,
                        inline: false,
                      },
                    ],
                    footer: { text: `Avatar Log · ${guild.name}` },
                    timestamp: new Date().toISOString(),
                  },
                ],
              }),
            });
            postedChanges++;
          }

          if (state.logServerAvatar && prevServer !== currServer) {
            const oldUrl = buildAvatarUrl(m.user.id, prevGlobal || null, m.user.discriminator, guild.id, prevServer || null, 512);
            const newUrl = buildAvatarUrl(m.user.id, currGlobal || null, m.user.discriminator, guild.id, currServer || null, 1024);

            await discordFetch(`/channels/${state.avatarLogChannelId}/messages`, {
              method: 'POST',
              body: JSON.stringify({
                embeds: [
                  {
                    color: 0x5865f2,
                    author: { name: `${m.user.username} (${displayName})`, icon_url: newUrl },
                    title: 'Foto Profil Server Diperbarui',
                    description: `<@${m.user.id}> mengganti foto profil server.`,
                    thumbnail: { url: oldUrl },
                    image: { url: newUrl },
                    fields: [
                      { name: 'Tipe Perubahan', value: 'Avatar Server', inline: true },
                      { name: 'User ID', value: `\`${m.user.id}\``, inline: true },
                    ],
                    footer: { text: `Avatar Log · ${guild.name}` },
                    timestamp: new Date().toISOString(),
                  },
                ],
              }),
            });
            postedChanges++;
          }

          state.avatars[m.user.id] = nextCombined;
          changed = true;
        }
      }

      if (changed) {
        await saveGuildState(stateChannelId, state, lastMessageId);
      }

      summary.push({
        guildId: guild.id,
        guildName: guild.name,
        postedChanges,
        initialized: state.initializedAvatars,
      });
    }

    sendJson(res, 200, { ok: true, checkedGuilds: summary.length, summary });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memeriksa avatar member.',
    });
  }
}
