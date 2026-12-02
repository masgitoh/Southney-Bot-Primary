import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

function sanitizeHttpUrl(raw) {
  if (!raw) return undefined;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

export const sayBuilder = new SlashCommandBuilder()
  .setName('say')
  .setDescription('Kirim pesan sebagai bot dalam bentuk teks biasa atau embed.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName('text')
      .setDescription('Kirim pesan teks biasa sebagai bot.')
      .addStringOption((o) => o.setName('pesan').setDescription('Isi pesan teks').setRequired(true))
      .addChannelOption((o) =>
        o
          .setName('channel')
          .setDescription('Channel tujuan (default: channel ini)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('embed')
      .setDescription('Kirim pesan embed sebagai bot.')
      .addStringOption((o) => o.setName('judul').setDescription('Judul embed').setRequired(true))
      .addStringOption((o) => o.setName('deskripsi').setDescription('Isi deskripsi embed').setRequired(true))
      .addStringOption((o) => o.setName('warna').setDescription('Hex warna, contoh: #5865F2'))
      .addChannelOption((o) =>
        o
          .setName('channel')
          .setDescription('Channel tujuan (default: channel ini)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      )
      .addStringOption((o) => o.setName('author').setDescription('Nama author embed'))
      .addStringOption((o) => o.setName('footer').setDescription('Teks footer embed'))
      .addStringOption((o) => o.setName('gambar').setDescription('URL gambar utama (https://...)'))
      .addStringOption((o) => o.setName('thumbnail').setDescription('URL thumbnail (https://...)'))
      .addStringOption((o) => o.setName('pesan_luar').setDescription('Teks biasa di atas embed (opsional)'))
  );

export async function handleSayCommand(interaction) {
  if (interaction.commandName !== 'say') return false;

  const sub = interaction.options.getSubcommand();
  const target = interaction.options.getChannel('channel') || interaction.channel;

  if (!target || !target.isTextBased()) {
    await interaction.reply({ content: 'Channel tujuan tidak valid.', flags: MessageFlags.Ephemeral });
    return true;
  }

  if (sub === 'text') {
    const content = interaction.options.getString('pesan', true).slice(0, 2000);
    await target.send({ content });
    await interaction.reply({ content: `Pesan teks terkirim ke <#${target.id}>.`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (sub === 'embed') {
    const title = interaction.options.getString('judul', true).slice(0, 256);
    const description = interaction.options.getString('deskripsi', true).slice(0, 4096);
    const rawColor = interaction.options.getString('warna') || '#5865F2';
    const color = /^#?[0-9a-fA-F]{6}$/.test(rawColor.trim())
      ? `#${rawColor.trim().replace(/^#/, '').toUpperCase()}`
      : '#5865F2';

    const embed = new EmbedBuilder().setTitle(title).setDescription(description).setColor(color).setTimestamp();

    const author = interaction.options.getString('author');
    const footer = interaction.options.getString('footer');
    const image = sanitizeHttpUrl(interaction.options.getString('gambar'));
    const thumbnail = sanitizeHttpUrl(interaction.options.getString('thumbnail'));
    const outerContent = interaction.options.getString('pesan_luar');

    if (author) embed.setAuthor({ name: author.slice(0, 256) });
    if (footer) embed.setFooter({ text: footer.slice(0, 2048) });
    if (image) embed.setImage(image);
    if (thumbnail) embed.setThumbnail(thumbnail);

    await target.send({
      content: outerContent ? outerContent.slice(0, 2000) : undefined,
      embeds: [embed],
    });
    await interaction.reply({ content: `Embed terkirim ke <#${target.id}>.`, flags: MessageFlags.Ephemeral });
    return true;
  }

  return false;
}
