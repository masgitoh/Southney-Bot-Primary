import {
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Guild,
  GuildMember,
  MessageFlags,
  Partials,
  REST,
  Routes,
  type ChatInputCommandInteraction,
  type ColorResolvable,
  type GuildTextBasedChannel,
  type TextChannel,
  type User,
} from 'discord.js';
import { slashCommandBuilders } from './commands.ts';
import { botStore } from './store.ts';
import type {
  BotMessageRecord,
  BotRuntimeStatus,
  DiscordGuildSummary,
  EmbedPayload,
  ModerationActionType,
} from './types.ts';

export function sanitizeHttpUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function normalizeHexColor(raw?: string | null): `#${string}` {
  if (!raw || typeof raw !== 'string') return '#5865F2';
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return '#5865F2';
}

export function buildDiscordEmbed(payload: EmbedPayload): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(normalizeHexColor(payload.color) as ColorResolvable);

  if (payload.title?.trim()) {
    embed.setTitle(payload.title.trim().slice(0, 256));
  }
  if (payload.description?.trim()) {
    embed.setDescription(payload.description.trim().slice(0, 4096));
  }
  if (payload.authorName?.trim()) {
    const iconURL = sanitizeHttpUrl(payload.authorIconUrl);
    embed.setAuthor({
      name: payload.authorName.trim().slice(0, 256),
      ...(iconURL ? { iconURL } : {}),
    });
  }
  if (payload.footerText?.trim()) {
    embed.setFooter({ text: payload.footerText.trim().slice(0, 2048) });
  }
  const thumb = sanitizeHttpUrl(payload.thumbnailUrl);
  if (thumb) {
    embed.setThumbnail(thumb);
  }
  const image = sanitizeHttpUrl(payload.imageUrl);
  if (image) {
    embed.setImage(image);
  }
  if (payload.showTimestamp) {
    embed.setTimestamp();
  }
  if (Array.isArray(payload.fields) && payload.fields.length > 0) {
    const validFields = payload.fields
      .filter((f) => f.name?.trim() && f.value?.trim())
      .slice(0, 25)
      .map((f) => ({
        name: f.name.trim().slice(0, 256),
        value: f.value.trim().slice(0, 1024),
        inline: Boolean(f.inline),
      }));
    if (validFields.length > 0) {
      embed.addFields(validFields);
    }
  }
  return embed;
}

class DiscordBotManager {
  private client: Client | null = null;
  private connecting = false;
  private connected = false;
  private lastError: string | null = null;

  async startIfConfigured(): Promise<void> {
    const token = process.env.DISCORD_TOKEN?.trim();
    if (!token) {
      this.connected = false;
      this.connecting = false;
      return;
    }

    if (this.client && (this.connected || this.connecting)) {
      return;
    }

    this.connecting = true;
    this.lastError = null;

    const client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildMessages,
      ],
      partials: [Partials.User, Partials.GuildMember],
    });

    this.client = client;
    this.registerListeners(client);

    try {
      await client.login(token);
    } catch (err) {
      this.connecting = false;
      this.connected = false;
      this.lastError = err instanceof Error ? err.message : 'Gagal login ke Discord Gateway.';
      console.error('[SouthNey] Login error:', this.lastError);
    }
  }

  private registerListeners(client: Client): void {
    client.once(Events.ClientReady, async (readyClient) => {
      this.connecting = false;
      this.connected = true;
      this.lastError = null;
      console.log(`[SouthNey] Logged in as ${readyClient.user.tag}`);

      for (const guild of readyClient.guilds.cache.values()) {
        botStore.getOrCreateGuildConfig(guild.id, guild.name);
      }

      try {
        await this.syncSlashCommands();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan slash commands.';
        this.lastError = msg;
        console.warn(`[SouthNey] Slash command sync warning: ${msg}`);
      }
    });

    client.on(Events.GuildCreate, (guild) => {
      botStore.getOrCreateGuildConfig(guild.id, guild.name);
    });

    client.on(Events.InteractionCreate, async (interaction) => {
      if (!interaction.isChatInputCommand()) return;
      try {
        await this.handleSlashCommand(interaction);
      } catch (err) {
        console.error('[SouthNey] Slash command error:', err);
        const message =
          err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses command.';
        if (interaction.replied || interaction.deferred) {
          await interaction
            .followUp({ content: `Gagal: ${message}`, flags: MessageFlags.Ephemeral })
            .catch(() => {});
        } else {
          await interaction
            .reply({ content: `Gagal: ${message}`, flags: MessageFlags.Ephemeral })
            .catch(() => {});
        }
      }
    });

    // Global Discord avatar change listener
    client.on(Events.UserUpdate, async (oldUser, newUser) => {
      try {
        if (oldUser.avatar === newUser.avatar) return;
        const oldUrl = oldUser.displayAvatarURL({ size: 512, forceStatic: false });
        const newUrl = newUser.displayAvatarURL({ size: 1024, forceStatic: false });

        for (const guild of client.guilds.cache.values()) {
          const config = botStore.getOrCreateGuildConfig(guild.id, guild.name);
          if (!config.avatarLogEnabled || !config.logGlobalAvatar || !config.avatarLogChannelId) {
            continue;
          }

          let member: GuildMember | null = guild.members.cache.get(newUser.id) ?? null;
          if (!member) {
            member = await guild.members.fetch(newUser.id).catch(() => null);
          }
          if (!member) continue;

          await this.postAvatarChangeToGuild(
            guild,
            newUser,
            member.displayName,
            'global',
            oldUrl,
            newUrl,
            config.avatarLogChannelId
          );
        }
      } catch (err) {
        console.error('[SouthNey] UserUpdate avatar log error:', err);
      }
    });

    // Server-specific Nitro avatar change listener
    client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
      try {
        if (oldMember.avatar === newMember.avatar) return;
        const config = botStore.getOrCreateGuildConfig(newMember.guild.id, newMember.guild.name);
        if (!config.avatarLogEnabled || !config.logServerAvatar || !config.avatarLogChannelId) {
          return;
        }

        const oldUrl = oldMember.displayAvatarURL({ size: 512, forceStatic: false });
        const newUrl = newMember.displayAvatarURL({ size: 1024, forceStatic: false });

        await this.postAvatarChangeToGuild(
          newMember.guild,
          newMember.user,
          newMember.displayName,
          'server',
          oldUrl,
          newUrl,
          config.avatarLogChannelId
        );
      } catch (err) {
        console.error('[SouthNey] GuildMemberUpdate avatar log error:', err);
      }
    });
  }

  private async postAvatarChangeToGuild(
    guild: Guild,
    user: User,
    displayName: string,
    changeType: 'global' | 'server',
    oldAvatarUrl: string,
    newAvatarUrl: string,
    channelId: string
  ): Promise<void> {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

    const textChannel = channel as GuildTextBasedChannel;
    const title =
      changeType === 'global'
        ? 'Foto Profil Member Diperbarui'
        : 'Foto Profil Server Diperbarui';

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setAuthor({
        name: `${user.username} (${displayName})`,
        iconURL: newAvatarUrl,
      })
      .setTitle(title)
      .setDescription(`<@${user.id}> baru saja mengganti foto profilnya.`)
      .setThumbnail(oldAvatarUrl)
      .setImage(newAvatarUrl)
      .addFields(
        { name: 'Tipe Perubahan', value: changeType === 'global' ? 'Avatar Global' : 'Avatar Server', inline: true },
        { name: 'User ID', value: `\`${user.id}\``, inline: true },
        {
          name: 'Tautan Resolusi Penuh',
          value: `[Foto Sebelumnya](${oldAvatarUrl}) · [Foto Baru](${newAvatarUrl})`,
          inline: false,
        }
      )
      .setFooter({ text: `Avatar Log · ${guild.name}` })
      .setTimestamp();

    await textChannel.send({ embeds: [embed] });

    botStore.addAvatarLog({
      guildId: guild.id,
      userId: user.id,
      username: user.username,
      displayName,
      changeType,
      oldAvatarUrl,
      newAvatarUrl,
      postedChannelId: textChannel.id,
      postedChannelName: textChannel.name,
      source: 'live',
    });
  }

  private async sendModLog(
    guild: Guild,
    action: ModerationActionType,
    targetLabel: string,
    moderatorTag: string,
    reason: string,
    extra?: string
  ): Promise<void> {
    const config = botStore.getOrCreateGuildConfig(guild.id, guild.name);
    if (!config.modLogEnabled || !config.modLogChannelId) return;

    const channel = await guild.channels.fetch(config.modLogChannelId).catch(() => null);
    if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

    const colorMap: Record<ModerationActionType, `#${string}`> = {
      warn: '#D97706',
      timeout: '#EA580C',
      untimeout: '#16A34A',
      kick: '#DC2626',
      ban: '#991B1B',
      purge: '#5865F2',
    };

    const embed = new EmbedBuilder()
      .setColor(colorMap[action])
      .setTitle(`Log Moderasi · ${action.toUpperCase()}`)
      .addFields(
        { name: 'Target', value: targetLabel, inline: true },
        { name: 'Moderator', value: moderatorTag, inline: true },
        ...(extra ? [{ name: 'Detail', value: extra, inline: true }] : []),
        { name: 'Alasan', value: reason || 'Tidak ada alasan dicantumkan', inline: false }
      )
      .setTimestamp();

    await (channel as GuildTextBasedChannel).send({ embeds: [embed] }).catch(() => {});
  }

  private async handleSlashCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guild = interaction.guild;
    if (!guild) {
      await interaction.reply({
        content: 'Command ini hanya dapat digunakan di dalam server Discord.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const { commandName } = interaction;

    if (commandName === 'avatar-log') {
      const sub = interaction.options.getSubcommand();
      if (sub === 'set') {
        const channel = interaction.options.getChannel('channel', true);
        const logGlobal = interaction.options.getBoolean('log_global') ?? true;
        const logServer = interaction.options.getBoolean('log_server') ?? true;

        const updated = botStore.updateGuildConfig(guild.id, {
          guildName: guild.name,
          avatarLogEnabled: true,
          avatarLogChannelId: channel.id,
          avatarLogChannelName: channel.name ?? channel.id,
          logGlobalAvatar: logGlobal,
          logServerAvatar: logServer,
        });

        await interaction.reply({
          content: `Avatar log aktif. Setiap member mengganti foto profil, foto akan diposting ke <#${updated.avatarLogChannelId}> (Global: ${updated.logGlobalAvatar ? 'Ya' : 'Tidak'}, Server: ${updated.logServerAvatar ? 'Ya' : 'Tidak'}).`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (sub === 'status') {
        const cfg = botStore.getOrCreateGuildConfig(guild.id, guild.name);
        const chText = cfg.avatarLogChannelId ? `<#${cfg.avatarLogChannelId}>` : 'Belum diatur';
        await interaction.reply({
          content: `Status Avatar Log: **${cfg.avatarLogEnabled ? 'Aktif' : 'Nonaktif'}**\nChannel: ${chText}\nAvatar Global: ${cfg.logGlobalAvatar ? 'Aktif' : 'Nonaktif'} | Avatar Server: ${cfg.logServerAvatar ? 'Aktif' : 'Nonaktif'}`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (sub === 'disable') {
        botStore.updateGuildConfig(guild.id, {
          guildName: guild.name,
          avatarLogEnabled: false,
        });
        await interaction.reply({
          content: 'Avatar log dinonaktifkan. Gunakan `/avatar-log set` untuk mengaktifkan kembali.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
    }

    if (commandName === 'mod-log') {
      const sub = interaction.options.getSubcommand();
      if (sub === 'set') {
        const channel = interaction.options.getChannel('channel', true);
        botStore.updateGuildConfig(guild.id, {
          guildName: guild.name,
          modLogEnabled: true,
          modLogChannelId: channel.id,
          modLogChannelName: channel.name ?? channel.id,
        });
        await interaction.reply({
          content: `Channel log moderasi diatur ke <#${channel.id}>.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (sub === 'status') {
        const cfg = botStore.getOrCreateGuildConfig(guild.id, guild.name);
        await interaction.reply({
          content: `Status Mod Log: **${cfg.modLogEnabled ? 'Aktif' : 'Nonaktif'}** · Channel: ${cfg.modLogChannelId ? `<#${cfg.modLogChannelId}>` : 'Belum diatur'}`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (sub === 'disable') {
        botStore.updateGuildConfig(guild.id, { guildName: guild.name, modLogEnabled: false });
        await interaction.reply({
          content: 'Log moderasi dinonaktifkan.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
    }

    if (commandName === 'say') {
      const sub = interaction.options.getSubcommand();
      const targetChannelOpt = interaction.options.getChannel('channel');
      const resolvedChannel = (targetChannelOpt ?? interaction.channel) as GuildTextBasedChannel | null;

      if (!resolvedChannel || !resolvedChannel.isTextBased()) {
        await interaction.reply({
          content: 'Channel tujuan tidak valid untuk mengirim pesan.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (sub === 'text') {
        const text = interaction.options.getString('pesan', true);
        await resolvedChannel.send({ content: text.slice(0, 2000) });

        botStore.addSentMessage({
          guildId: guild.id,
          channelId: resolvedChannel.id,
          channelName: resolvedChannel.name ?? resolvedChannel.id,
          mode: 'text',
          content: text.slice(0, 2000),
          sentBy: interaction.user.username,
          source: 'live',
        });

        await interaction.reply({
          content: `Pesan teks biasa terkirim ke <#${resolvedChannel.id}>.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (sub === 'embed') {
        const title = interaction.options.getString('judul', true);
        const description = interaction.options.getString('deskripsi', true);
        const color = normalizeHexColor(interaction.options.getString('warna'));
        const footerText = interaction.options.getString('footer') ?? undefined;
        const imageUrl = sanitizeHttpUrl(interaction.options.getString('gambar'));
        const thumbnailUrl = sanitizeHttpUrl(interaction.options.getString('thumbnail'));
        const outerContent = interaction.options.getString('pesan_luar') ?? '';

        const payload: EmbedPayload = {
          title,
          description,
          color,
          footerText,
          imageUrl,
          thumbnailUrl,
          showTimestamp: true,
          fields: [],
        };

        const embed = buildDiscordEmbed(payload);
        await resolvedChannel.send({
          content: outerContent ? outerContent.slice(0, 2000) : undefined,
          embeds: [embed],
        });

        botStore.addSentMessage({
          guildId: guild.id,
          channelId: resolvedChannel.id,
          channelName: resolvedChannel.name ?? resolvedChannel.id,
          mode: 'embed',
          content: outerContent.slice(0, 2000),
          embed: payload,
          sentBy: interaction.user.username,
          source: 'live',
        });

        await interaction.reply({
          content: `Embed berhasil dikirim ke <#${resolvedChannel.id}>.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
    }

    if (commandName === 'ban') {
      const target = interaction.options.getUser('member', true);
      const reason = interaction.options.getString('alasan') ?? 'Melanggar peraturan server';
      const deleteDays = interaction.options.getInteger('hapus_hari') ?? 0;

      const member = await guild.members.fetch(target.id).catch(() => null);
      if (member && !member.bannable) {
        await interaction.reply({
          content: `Tidak bisa ban ${target.username} karena hirarki role lebih tinggi atau setara dengan bot.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await guild.members.ban(target.id, {
        reason: `${reason} (oleh ${interaction.user.username})`,
        deleteMessageSeconds: deleteDays * 86400,
      });

      const modCase = botStore.addModerationCase({
        guildId: guild.id,
        action: 'ban',
        targetUserId: target.id,
        targetUsername: target.username,
        moderatorId: interaction.user.id,
        moderatorUsername: interaction.user.username,
        reason,
        source: 'live',
      });

      await this.sendModLog(
        guild,
        'ban',
        `${target.username} (<@${target.id}>)`,
        interaction.user.username,
        reason,
        `Kasus #${modCase.caseNumber}`
      );

      await interaction.reply({
        content: `**${target.username}** telah di-ban (Kasus #${modCase.caseNumber}). Alasan: ${reason}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (commandName === 'kick') {
      const target = interaction.options.getUser('member', true);
      const reason = interaction.options.getString('alasan') ?? 'Melanggar peraturan server';
      const member = await guild.members.fetch(target.id).catch(() => null);

      if (!member) {
        await interaction.reply({
          content: 'Member tidak ditemukan di server ini.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (!member.kickable) {
        await interaction.reply({
          content: `Tidak dapat meng-kick ${target.username} karena hirarki role.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await member.kick(`${reason} (oleh ${interaction.user.username})`);
      const modCase = botStore.addModerationCase({
        guildId: guild.id,
        action: 'kick',
        targetUserId: target.id,
        targetUsername: target.username,
        moderatorId: interaction.user.id,
        moderatorUsername: interaction.user.username,
        reason,
        source: 'live',
      });

      await this.sendModLog(
        guild,
        'kick',
        `${target.username} (<@${target.id}>)`,
        interaction.user.username,
        reason,
        `Kasus #${modCase.caseNumber}`
      );

      await interaction.reply({
        content: `**${target.username}** telah di-kick (Kasus #${modCase.caseNumber}).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (commandName === 'timeout') {
      const target = interaction.options.getUser('member', true);
      const minutes = interaction.options.getInteger('durasi_menit', true);
      const reason = interaction.options.getString('alasan') ?? 'Pelanggaran tata tertib';
      const member = await guild.members.fetch(target.id).catch(() => null);

      if (!member || !member.moderatable) {
        await interaction.reply({
          content: `Member ${target.username} tidak ditemukan atau tidak bisa di-timeout oleh bot.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await member.timeout(minutes * 60_000, `${reason} (oleh ${interaction.user.username})`);
      const modCase = botStore.addModerationCase({
        guildId: guild.id,
        action: 'timeout',
        targetUserId: target.id,
        targetUsername: target.username,
        moderatorId: interaction.user.id,
        moderatorUsername: interaction.user.username,
        reason,
        durationMinutes: minutes,
        source: 'live',
      });

      await this.sendModLog(
        guild,
        'timeout',
        `${target.username} (<@${target.id}>)`,
        interaction.user.username,
        reason,
        `${minutes} menit · Kasus #${modCase.caseNumber}`
      );

      await interaction.reply({
        content: `**${target.username}** di-timeout selama **${minutes} menit** (Kasus #${modCase.caseNumber}).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (commandName === 'untimeout') {
      const target = interaction.options.getUser('member', true);
      const reason = interaction.options.getString('alasan') ?? 'Timeout dicabut oleh moderator';
      const member = await guild.members.fetch(target.id).catch(() => null);

      if (!member || !member.moderatable) {
        await interaction.reply({
          content: `Tidak dapat mencabut timeout ${target.username}.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await member.timeout(null, reason);
      const modCase = botStore.addModerationCase({
        guildId: guild.id,
        action: 'untimeout',
        targetUserId: target.id,
        targetUsername: target.username,
        moderatorId: interaction.user.id,
        moderatorUsername: interaction.user.username,
        reason,
        source: 'live',
      });

      await this.sendModLog(
        guild,
        'untimeout',
        `${target.username} (<@${target.id}>)`,
        interaction.user.username,
        reason,
        `Kasus #${modCase.caseNumber}`
      );

      await interaction.reply({
        content: `Timeout **${target.username}** telah dicabut (Kasus #${modCase.caseNumber}).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (commandName === 'warn') {
      const target = interaction.options.getUser('member', true);
      const reason = interaction.options.getString('alasan', true);

      const modCase = botStore.addModerationCase({
        guildId: guild.id,
        action: 'warn',
        targetUserId: target.id,
        targetUsername: target.username,
        moderatorId: interaction.user.id,
        moderatorUsername: interaction.user.username,
        reason,
        source: 'live',
      });

      const warnings = botStore.getUserWarnings(guild.id, target.id);
      await this.sendModLog(
        guild,
        'warn',
        `${target.username} (<@${target.id}>)`,
        interaction.user.username,
        reason,
        `Total Peringatan: ${warnings.count} · Kasus #${modCase.caseNumber}`
      );

      await interaction.reply({
        content: `**${target.username}** diberi peringatan (Total: ${warnings.count} · Kasus #${modCase.caseNumber}). Alasan: ${reason}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (commandName === 'warnings') {
      const target = interaction.options.getUser('member', true);
      const warnings = botStore.getUserWarnings(guild.id, target.id);

      if (warnings.cases.length === 0) {
        await interaction.reply({
          content: `**${target.username}** tidak memiliki riwayat peringatan.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const lines = warnings.cases
        .slice(0, 10)
        .map((c) => `• **Kasus #${c.caseNumber}** (${new Date(c.timestamp).toLocaleDateString('id-ID')}): ${c.reason} — oleh ${c.moderatorUsername}`)
        .join('\n');

      await interaction.reply({
        content: `Riwayat peringatan **${target.username}** (${warnings.count} total):\n${lines}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (commandName === 'purge') {
      const amount = interaction.options.getInteger('jumlah', true);
      const filterUser = interaction.options.getUser('member');
      const channel = interaction.channel as TextChannel | null;

      if (!channel || !('bulkDelete' in channel)) {
        await interaction.reply({
          content: 'Channel ini tidak mendukung penghapusan pesan massal.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const fetched = await channel.messages.fetch({ limit: Math.min(amount, 100) });
      const targets = filterUser
        ? fetched.filter((m) => m.author.id === filterUser.id)
        : fetched;
      const deleted = await channel.bulkDelete(targets, true);

      const modCase = botStore.addModerationCase({
        guildId: guild.id,
        action: 'purge',
        targetUserId: filterUser?.id ?? channel.id,
        targetUsername: filterUser ? filterUser.username : `#${channel.name}`,
        moderatorId: interaction.user.id,
        moderatorUsername: interaction.user.username,
        reason: filterUser
          ? `Hapus pesan ${filterUser.username} di #${channel.name}`
          : `Pembersihan pesan di #${channel.name}`,
        deletedCount: deleted.size,
        source: 'live',
      });

      await this.sendModLog(
        guild,
        'purge',
        `#${channel.name}`,
        interaction.user.username,
        modCase.reason,
        `${deleted.size} pesan dihapus`
      );

      await interaction.editReply({
        content: `Berhasil menghapus **${deleted.size}** pesan di <#${channel.id}>.`,
      });
    }
  }

  async syncSlashCommands(): Promise<{ count: number; scope: 'guild' | 'global'; warning?: string }> {
    const token = process.env.DISCORD_TOKEN?.trim();
    const clientId = this.client?.user?.id || process.env.DISCORD_CLIENT_ID?.trim();
    const guildId = process.env.DISCORD_GUILD_ID?.trim();

    if (!token || !clientId) {
      throw new Error('DISCORD_TOKEN dan DISCORD_CLIENT_ID diperlukan untuk mendaftarkan slash commands.');
    }

    const rest = new REST({ version: '10' }).setToken(token);
    const body = slashCommandBuilders.map((b) => b.toJSON());

    if (guildId) {
      const botInGuild = !this.client || !this.connected || this.client.guilds.cache.has(guildId);
      if (botInGuild) {
        try {
          await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
          this.lastError = null;
          return { count: body.length, scope: 'guild' };
        } catch (err) {
          const code = (err as { code?: number } | null)?.code;
          if (code !== 50001) throw err;
          // Fall back to global command registration when guild lacks applications.commands scope
          await rest.put(Routes.applicationCommands(clientId), { body });
          const warning =
            "Bot belum memiliki izin 'applications.commands' di server DISCORD_GUILD_ID (invite ulang dengan scope bot + applications.commands). Command didaftarkan secara global.";
          this.lastError = warning;
          return { count: body.length, scope: 'global', warning };
        }
      }
    }

    await rest.put(Routes.applicationCommands(clientId), { body });
    this.lastError = null;
    return { count: body.length, scope: 'global' };
  }

  async sendMessageFromDashboard(params: {
    guildId: string;
    channelId: string;
    mode: 'embed' | 'text';
    content: string;
    embed?: EmbedPayload;
  }): Promise<BotMessageRecord> {
    if (this.client && this.connected) {
      const guild = this.client.guilds.cache.get(params.guildId);
      if (guild) {
        const channel = await guild.channels.fetch(params.channelId).catch(() => null);
        if (!channel || !channel.isTextBased() || channel.isDMBased()) {
          throw new Error('Text channel Discord tidak ditemukan.');
        }

        const textChannel = channel as GuildTextBasedChannel;
        if (params.mode === 'text') {
          await textChannel.send({ content: params.content.slice(0, 2000) });
        } else {
          const built = buildDiscordEmbed(params.embed ?? { fields: [] });
          await textChannel.send({
            content: params.content.trim() ? params.content.slice(0, 2000) : undefined,
            embeds: [built],
          });
        }

        return botStore.addSentMessage({
          guildId: guild.id,
          channelId: textChannel.id,
          channelName: textChannel.name,
          mode: params.mode,
          content: params.content,
          embed: params.mode === 'embed' ? params.embed : undefined,
          sentBy: 'Dashboard Admin',
          source: 'live',
        });
      }
    }

    const demoChannelName = params.channelId.replace(/^demo-ch-/, '') || 'general';
    return botStore.addSentMessage({
      guildId: params.guildId,
      channelId: params.channelId,
      channelName: demoChannelName,
      mode: params.mode,
      content: params.content,
      embed: params.mode === 'embed' ? params.embed : undefined,
      sentBy: 'Dashboard Admin',
      source: 'simulated',
    });
  }

  getRuntimeStatus(): BotRuntimeStatus {
    const tokenConfigured = Boolean(process.env.DISCORD_TOKEN?.trim());
    const clientId = this.client?.user?.id || process.env.DISCORD_CLIENT_ID?.trim() || null;
    const guilds: DiscordGuildSummary[] = [];

    if (this.client && this.connected) {
      for (const guild of this.client.guilds.cache.values()) {
        const channels = guild.channels.cache
          .filter(
            (ch) =>
              ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement
          )
          .sort((a, b) => a.rawPosition - b.rawPosition)
          .map((ch) => ({
            id: ch.id,
            name: ch.name,
            parentName: ch.parent?.name ?? null,
          }));

        guilds.push({
          id: guild.id,
          name: guild.name,
          memberCount: guild.memberCount,
          iconUrl: guild.iconURL({ size: 128 }),
          channels,
        });
      }
    }

    const inviteUrl = clientId
      ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&permissions=1099511753238&scope=bot%20applications.commands`
      : null;

    return {
      tokenConfigured,
      clientIdConfigured: Boolean(clientId),
      publicKeyConfigured: Boolean(process.env.DISCORD_PUBLIC_KEY?.trim()),
      connected: this.connected,
      connecting: this.connecting,
      botTag: this.client?.user?.tag ?? null,
      botId: this.client?.user?.id ?? null,
      botAvatarUrl: this.client?.user?.displayAvatarURL({ size: 128 }) ?? null,
      lastError: this.lastError,
      inviteUrl,
      guilds,
    };
  }
}

export const discordBotManager = new DiscordBotManager();
