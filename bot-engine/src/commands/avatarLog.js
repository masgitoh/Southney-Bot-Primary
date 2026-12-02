import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { getGuildConfig, updateGuildConfig } from '../store/guildConfig.js';

export const avatarLogBuilder = new SlashCommandBuilder()
  .setName('avatar-log')
  .setDescription('Konfigurasi channel log saat member mengganti foto profil.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName('set')
      .setDescription('Pilih text channel untuk mengirim foto profil baru member.')
      .addChannelOption((o) =>
        o
          .setName('channel')
          .setDescription('Text channel tujuan avatar logs')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true)
      )
      .addBooleanOption((o) =>
        o.setName('log_global').setDescription('Log pergantian foto profil global Discord (default: true)')
      )
      .addBooleanOption((o) =>
        o.setName('log_server').setDescription('Log pergantian foto profil khusus server (default: true)')
      )
  )
  .addSubcommand((sub) =>
    sub.setName('status').setDescription('Lihat channel avatar log yang sedang aktif.')
  )
  .addSubcommand((sub) =>
    sub.setName('disable').setDescription('Nonaktifkan pengiriman log foto profil.')
  );

export async function handleAvatarLogCommand(interaction) {
  if (interaction.commandName !== 'avatar-log') return false;

  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guild.id;

  if (sub === 'set') {
    const channel = interaction.options.getChannel('channel', true);
    const logGlobal = interaction.options.getBoolean('log_global') ?? true;
    const logServer = interaction.options.getBoolean('log_server') ?? true;

    updateGuildConfig(guildId, {
      avatarLogEnabled: true,
      avatarLogChannelId: channel.id,
      logGlobalAvatar: logGlobal,
      logServerAvatar: logServer,
    });

    await interaction.reply({
      content: `Avatar log aktif di <#${channel.id}> (Global: ${logGlobal ? 'Ya' : 'Tidak'}, Server: ${logServer ? 'Ya' : 'Tidak'}).`,
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  if (sub === 'status') {
    const cfg = getGuildConfig(guildId);
    await interaction.reply({
      content: `Status Avatar Log: **${cfg.avatarLogEnabled ? 'Aktif' : 'Nonaktif'}**\nChannel: ${cfg.avatarLogChannelId ? `<#${cfg.avatarLogChannelId}>` : 'Belum diatur'}\nGlobal: ${cfg.logGlobalAvatar ? 'Ya' : 'Tidak'} | Server: ${cfg.logServerAvatar ? 'Ya' : 'Tidak'}`,
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  if (sub === 'disable') {
    updateGuildConfig(guildId, { avatarLogEnabled: false });
    await interaction.reply({
      content: 'Avatar log dinonaktifkan. Gunakan `/avatar-log set` untuk mengaktifkan kembali.',
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  return false;
}
