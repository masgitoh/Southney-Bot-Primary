import { EmbedBuilder, Events } from 'discord.js';
import { getGuildConfig } from '../store/guildConfig.js';

async function sendAvatarEmbed(guild, user, displayName, changeType, oldUrl, newUrl, channelId) {
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor('#5865F2')
    .setAuthor({
      name: `${user.username} (${displayName})`,
      iconURL: newUrl,
    })
    .setTitle(
      changeType === 'global' ? 'Foto Profil Member Diperbarui' : 'Foto Profil Server Diperbarui'
    )
    .setDescription(`<@${user.id}> baru saja mengganti foto profilnya.`)
    .setThumbnail(oldUrl)
    .setImage(newUrl)
    .addFields(
      {
        name: 'Tipe Perubahan',
        value: changeType === 'global' ? 'Avatar Global' : 'Avatar Server',
        inline: true,
      },
      { name: 'User ID', value: `\`${user.id}\``, inline: true },
      {
        name: 'Tautan Resolusi Penuh',
        value: `[Foto Sebelumnya](${oldUrl}) · [Foto Baru](${newUrl})`,
        inline: false,
      }
    )
    .setFooter({ text: `Avatar Log · ${guild.name}` })
    .setTimestamp();

  await channel.send({ embeds: [embed] }).catch((err) => {
    console.error('[AvatarUpdate] Gagal mengirim log avatar:', err);
  });
}

export function registerAvatarEvents(client) {
  client.on(Events.UserUpdate, async (oldUser, newUser) => {
    if (oldUser.avatar === newUser.avatar) return;
    const oldUrl = oldUser.displayAvatarURL({ size: 512, forceStatic: false });
    const newUrl = newUser.displayAvatarURL({ size: 1024, forceStatic: false });

    for (const guild of client.guilds.cache.values()) {
      const cfg = getGuildConfig(guild.id);
      if (!cfg.avatarLogEnabled || !cfg.logGlobalAvatar || !cfg.avatarLogChannelId) continue;

      const member = await guild.members.fetch(newUser.id).catch(() => null);
      if (!member) continue;

      await sendAvatarEmbed(
        guild,
        newUser,
        member.displayName,
        'global',
        oldUrl,
        newUrl,
        cfg.avatarLogChannelId
      );
    }
  });

  client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    if (oldMember.avatar === newMember.avatar) return;
    const cfg = getGuildConfig(newMember.guild.id);
    if (!cfg.avatarLogEnabled || !cfg.logServerAvatar || !cfg.avatarLogChannelId) return;

    const oldUrl = oldMember.displayAvatarURL({ size: 512, forceStatic: false });
    const newUrl = newMember.displayAvatarURL({ size: 1024, forceStatic: false });

    await sendAvatarEmbed(
      newMember.guild,
      newMember.user,
      newMember.displayName,
      'server',
      oldUrl,
      newUrl,
      cfg.avatarLogChannelId
    );
  });
}
