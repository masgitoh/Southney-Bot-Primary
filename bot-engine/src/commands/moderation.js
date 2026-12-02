import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { addUserWarning, getGuildConfig, updateGuildConfig } from '../store/guildConfig.js';

export const moderationBuilders = [
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban member dari server beserta alasan dan opsi hapus pesan.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan ban'))
    .addIntegerOption((o) =>
      o.setName('hapus_hari').setDescription('Hapus pesan 0-7 hari terakhir').setMinValue(0).setMaxValue(7)
    ),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Keluarkan member dari server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan kick')),

  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Beri timeout sementara kepada member (menit).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('durasi_menit').setDescription('Durasi 1-40320 menit').setMinValue(1).setMaxValue(40320).setRequired(true)
    )
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan timeout')),

  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Cabut status timeout member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan cabut timeout')),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Berikan peringatan tercatat kepada member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan peringatan').setRequired(true)),

  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Lihat riwayat peringatan seorang member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((o) => o.setName('member').setDescription('Member yang diperiksa').setRequired(true)),

  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Hapus sejumlah pesan terbaru di channel (1-100).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addIntegerOption((o) =>
      o.setName('jumlah').setDescription('Jumlah pesan 1-100').setMinValue(1).setMaxValue(100).setRequired(true)
    )
    .addUserOption((o) => o.setName('member').setDescription('Filter hanya pesan dari member tertentu')),

  new SlashCommandBuilder()
    .setName('mod-log')
    .setDescription('Atur text channel untuk log moderasi.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Tentukan channel tujuan log moderasi.')
        .addChannelOption((o) =>
          o.setName('channel').setDescription('Text channel tujuan').addChannelTypes(ChannelType.GuildText).setRequired(true)
        )
    )
    .addSubcommand((sub) => sub.setName('status').setDescription('Lihat status channel log moderasi.'))
    .addSubcommand((sub) => sub.setName('disable').setDescription('Nonaktifkan log moderasi.')),
];

async function sendModLog(guild, action, targetLabel, moderatorName, reason, color = '#5865F2') {
  const cfg = getGuildConfig(guild.id);
  if (!cfg.modLogEnabled || !cfg.modLogChannelId) return;
  const ch = await guild.channels.fetch(cfg.modLogChannelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`Log Moderasi · ${action}`)
    .addFields(
      { name: 'Target', value: targetLabel, inline: true },
      { name: 'Moderator', value: moderatorName, inline: true },
      { name: 'Alasan', value: reason || 'Tidak ada alasan', inline: false }
    )
    .setTimestamp();

  await ch.send({ embeds: [embed] }).catch(() => {});
}

export async function handleModerationCommand(interaction) {
  const { commandName, guild } = interaction;

  if (commandName === 'mod-log') {
    const sub = interaction.options.getSubcommand();
    if (sub === 'set') {
      const ch = interaction.options.getChannel('channel', true);
      updateGuildConfig(guild.id, { modLogEnabled: true, modLogChannelId: ch.id });
      await interaction.reply({ content: `Channel log moderasi diatur ke <#${ch.id}>.`, flags: MessageFlags.Ephemeral });
      return true;
    }
    if (sub === 'status') {
      const cfg = getGuildConfig(guild.id);
      await interaction.reply({
        content: `Status Mod Log: **${cfg.modLogEnabled ? 'Aktif' : 'Nonaktif'}** · Channel: ${cfg.modLogChannelId ? `<#${cfg.modLogChannelId}>` : 'Belum diatur'}`,
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
    if (sub === 'disable') {
      updateGuildConfig(guild.id, { modLogEnabled: false });
      await interaction.reply({ content: 'Log moderasi dinonaktifkan.', flags: MessageFlags.Ephemeral });
      return true;
    }
  }

  if (commandName === 'ban') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan') || 'Melanggar aturan server';
    const days = interaction.options.getInteger('hapus_hari') || 0;
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (member && !member.bannable) {
      await interaction.reply({ content: `Tidak bisa ban ${user.username} karena hirarki role.`, flags: MessageFlags.Ephemeral });
      return true;
    }
    await guild.members.ban(user.id, { reason, deleteMessageSeconds: days * 86400 });
    await sendModLog(guild, 'BAN', `${user.username} (<@${user.id}>)`, interaction.user.username, reason, '#DC2626');
    await interaction.reply({ content: `**${user.username}** telah di-ban. Alasan: ${reason}`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (commandName === 'kick') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan') || 'Melanggar aturan server';
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member || !member.kickable) {
      await interaction.reply({ content: `Tidak dapat meng-kick ${user.username}.`, flags: MessageFlags.Ephemeral });
      return true;
    }
    await member.kick(reason);
    await sendModLog(guild, 'KICK', `${user.username} (<@${user.id}>)`, interaction.user.username, reason, '#DC2626');
    await interaction.reply({ content: `**${user.username}** telah di-kick.`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (commandName === 'timeout') {
    const user = interaction.options.getUser('member', true);
    const mins = interaction.options.getInteger('durasi_menit', true);
    const reason = interaction.options.getString('alasan') || 'Melanggar tata tertib';
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member || !member.moderatable) {
      await interaction.reply({ content: `Tidak dapat men-timeout ${user.username}.`, flags: MessageFlags.Ephemeral });
      return true;
    }
    await member.timeout(mins * 60_000, reason);
    await sendModLog(guild, `TIMEOUT (${mins}m)`, `${user.username} (<@${user.id}>)`, interaction.user.username, reason, '#EA580C');
    await interaction.reply({ content: `**${user.username}** di-timeout selama ${mins} menit.`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (commandName === 'untimeout') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan') || 'Timeout dicabut';
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member || !member.moderatable) {
      await interaction.reply({ content: `Tidak dapat mencabut timeout ${user.username}.`, flags: MessageFlags.Ephemeral });
      return true;
    }
    await member.timeout(null, reason);
    await sendModLog(guild, 'UNTIMEOUT', `${user.username} (<@${user.id}>)`, interaction.user.username, reason, '#16A34A');
    await interaction.reply({ content: `Timeout **${user.username}** telah dicabut.`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (commandName === 'warn') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan', true);
    const list = addUserWarning(guild.id, user.id, interaction.user.username, reason);
    await sendModLog(guild, `WARN (#${list.length})`, `${user.username} (<@${user.id}>)`, interaction.user.username, reason, '#D97706');
    await interaction.reply({ content: `**${user.username}** diberi peringatan ke-${list.length}: ${reason}`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (commandName === 'warnings') {
    const user = interaction.options.getUser('member', true);
    const cfg = getGuildConfig(guild.id);
    const list = cfg.warnings?.[user.id] ?? [];
    if (list.length === 0) {
      await interaction.reply({ content: `**${user.username}** tidak memiliki riwayat peringatan.`, flags: MessageFlags.Ephemeral });
      return true;
    }
    const text = list
      .slice(0, 10)
      .map((w, i) => `${i + 1}. ${w.reason} — oleh ${w.moderator}`)
      .join('\n');
    await interaction.reply({ content: `Riwayat peringatan **${user.username}** (${list.length}):\n${text}`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (commandName === 'purge') {
    const amount = interaction.options.getInteger('jumlah', true);
    const filterUser = interaction.options.getUser('member');
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const fetched = await interaction.channel.messages.fetch({ limit: amount });
    const targets = filterUser ? fetched.filter((m) => m.author.id === filterUser.id) : fetched;
    const deleted = await interaction.channel.bulkDelete(targets, true);
    await sendModLog(
      guild,
      `PURGE (${deleted.size})`,
      filterUser ? `${filterUser.username} di <#${interaction.channel.id}>` : `<#${interaction.channel.id}>`,
      interaction.user.username,
      'Pembersihan pesan massal'
    );
    await interaction.editReply({ content: `Berhasil menghapus **${deleted.size}** pesan.` });
    return true;
  }

  return false;
}
