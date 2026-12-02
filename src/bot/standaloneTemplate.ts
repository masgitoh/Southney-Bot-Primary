export const standaloneBotPackageJson = `{
  "name": "sentinel-discord-bot",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node index.js"
  },
  "dependencies": {
    "discord.js": "^14.16.3",
    "dotenv": "^16.4.7"
  }
}`;

export const standaloneBotCode = `import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Partials,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';

const CONFIG_PATH = path.resolve(process.cwd(), 'guild-config.json');

function loadConfigs() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch (err) {
    console.error('Failed to read config:', err);
  }
  return {};
}

function saveConfigs(configs) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(configs, null, 2), 'utf8');
}

const guildConfigs = loadConfigs();

function getGuildConfig(guildId) {
  if (!guildConfigs[guildId]) {
    guildConfigs[guildId] = {
      avatarLogEnabled: false,
      avatarLogChannelId: null,
      logGlobalAvatar: true,
      logServerAvatar: true,
      modLogChannelId: null,
      warnings: {},
    };
  }
  return guildConfigs[guildId];
}

const commands = [
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban member dari server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan ban'))
    .addIntegerOption((o) => o.setName('hapus_hari').setDescription('Hapus pesan 0-7 hari').setMinValue(0).setMaxValue(7)),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick member dari server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan kick')),

  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Timeout member sementara')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addIntegerOption((o) => o.setName('durasi_menit').setDescription('Durasi menit').setMinValue(1).setMaxValue(40320).setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan timeout')),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Beri peringatan ke member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member target').setRequired(true))
    .addStringOption((o) => o.setName('alasan').setDescription('Alasan peringatan').setRequired(true)),

  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Hapus pesan massal (1-100)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('jumlah').setDescription('Jumlah pesan').setMinValue(1).setMaxValue(100).setRequired(true)),

  new SlashCommandBuilder()
    .setName('say')
    .setDescription('Kirim pesan sebagai bot (teks biasa atau embed)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addSubcommand((sub) =>
      sub
        .setName('text')
        .setDescription('Kirim teks biasa sebagai bot')
        .addStringOption((o) => o.setName('pesan').setDescription('Isi pesan').setRequired(true))
        .addChannelOption((o) => o.setName('channel').setDescription('Channel tujuan').addChannelTypes(ChannelType.GuildText))
    )
    .addSubcommand((sub) =>
      sub
        .setName('embed')
        .setDescription('Kirim embed sebagai bot')
        .addStringOption((o) => o.setName('judul').setDescription('Judul embed').setRequired(true))
        .addStringOption((o) => o.setName('deskripsi').setDescription('Isi embed').setRequired(true))
        .addStringOption((o) => o.setName('warna').setDescription('Hex color (#5865F2)'))
        .addChannelOption((o) => o.setName('channel').setDescription('Channel tujuan').addChannelTypes(ChannelType.GuildText))
        .addStringOption((o) => o.setName('gambar').setDescription('URL gambar (https://...)'))
        .addStringOption((o) => o.setName('footer').setDescription('Footer embed'))
    ),

  new SlashCommandBuilder()
    .setName('avatar-log')
    .setDescription('Atur text channel log pergantian foto profil member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Pilih text channel untuk post foto profil baru member')
        .addChannelOption((o) =>
          o.setName('channel').setDescription('Channel tujuan').addChannelTypes(ChannelType.GuildText).setRequired(true)
        )
        .addBooleanOption((o) => o.setName('log_global').setDescription('Log avatar global Discord'))
        .addBooleanOption((o) => o.setName('log_server').setDescription('Log avatar khusus server'))
    )
    .addSubcommand((sub) => sub.setName('status').setDescription('Cek channel avatar log aktif'))
    .addSubcommand((sub) => sub.setName('disable').setDescription('Nonaktifkan avatar log')),

  new SlashCommandBuilder()
    .setName('mod-log')
    .setDescription('Atur text channel log moderasi')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Pilih channel log moderasi')
        .addChannelOption((o) => o.setName('channel').setDescription('Channel tujuan').addChannelTypes(ChannelType.GuildText).setRequired(true))
    ),
];

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
  ],
  partials: [Partials.User, Partials.GuildMember],
});

client.once(Events.ClientReady, async (readyClient) => {
  console.log(\`Bot aktif sebagai \${readyClient.user.tag}\`);
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  const clientId = process.env.DISCORD_CLIENT_ID || readyClient.user.id;
  await rest.put(Routes.applicationCommands(clientId), {
    body: commands.map((c) => c.toJSON()),
  });
  console.log('Slash commands berhasil didaftarkan.');
});

// Log pergantian foto profil global Discord
client.on(Events.UserUpdate, async (oldUser, newUser) => {
  if (oldUser.avatar === newUser.avatar) return;
  const oldUrl = oldUser.displayAvatarURL({ size: 512, forceStatic: false });
  const newUrl = newUser.displayAvatarURL({ size: 1024, forceStatic: false });

  for (const guild of client.guilds.cache.values()) {
    const cfg = getGuildConfig(guild.id);
    if (!cfg.avatarLogEnabled || !cfg.logGlobalAvatar || !cfg.avatarLogChannelId) continue;

    const member = await guild.members.fetch(newUser.id).catch(() => null);
    if (!member) continue;

    const ch = await guild.channels.fetch(cfg.avatarLogChannelId).catch(() => null);
    if (!ch || !ch.isTextBased()) continue;

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setAuthor({ name: newUser.username, iconURL: newUrl })
      .setTitle('Foto Profil Member Diperbarui')
      .setDescription(\`<@\${newUser.id}> baru saja mengganti foto profilnya.\`)
      .setThumbnail(oldUrl)
      .setImage(newUrl)
      .addFields({ name: 'Tautan', value: \`[Foto Lama](\${oldUrl}) · [Foto Baru](\${newUrl})\` })
      .setTimestamp();

    await ch.send({ embeds: [embed] });
  }
});

// Log pergantian foto profil khusus server (Nitro)
client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  if (oldMember.avatar === newMember.avatar) return;
  const cfg = getGuildConfig(newMember.guild.id);
  if (!cfg.avatarLogEnabled || !cfg.logServerAvatar || !cfg.avatarLogChannelId) return;

  const ch = await newMember.guild.channels.fetch(cfg.avatarLogChannelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;

  const oldUrl = oldMember.displayAvatarURL({ size: 512, forceStatic: false });
  const newUrl = newMember.displayAvatarURL({ size: 1024, forceStatic: false });

  const embed = new EmbedBuilder()
    .setColor('#5865F2')
    .setAuthor({ name: newMember.user.username, iconURL: newUrl })
    .setTitle('Foto Profil Server Diperbarui')
    .setDescription(\`<@\${newMember.id}> mengganti foto profil server.\`)
    .setThumbnail(oldUrl)
    .setImage(newUrl)
    .setTimestamp();

  await ch.send({ embeds: [embed] });
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || !interaction.guild) return;
  const cfg = getGuildConfig(interaction.guild.id);

  if (interaction.commandName === 'avatar-log') {
    const sub = interaction.options.getSubcommand();
    if (sub === 'set') {
      const ch = interaction.options.getChannel('channel', true);
      cfg.avatarLogEnabled = true;
      cfg.avatarLogChannelId = ch.id;
      cfg.logGlobalAvatar = interaction.options.getBoolean('log_global') ?? true;
      cfg.logServerAvatar = interaction.options.getBoolean('log_server') ?? true;
      saveConfigs(guildConfigs);
      return interaction.reply({ content: \`Avatar log diatur ke <#\${ch.id}>.\`, flags: MessageFlags.Ephemeral });
    }
    if (sub === 'status') {
      return interaction.reply({
        content: \`Status: \${cfg.avatarLogEnabled ? 'Aktif' : 'Nonaktif'} | Channel: \${cfg.avatarLogChannelId ? \`<#\${cfg.avatarLogChannelId}>\` : 'Belum diatur'}\`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (sub === 'disable') {
      cfg.avatarLogEnabled = false;
      saveConfigs(guildConfigs);
      return interaction.reply({ content: 'Avatar log dinonaktifkan.', flags: MessageFlags.Ephemeral });
    }
  }

  if (interaction.commandName === 'say') {
    const sub = interaction.options.getSubcommand();
    const target = interaction.options.getChannel('channel') || interaction.channel;
    if (sub === 'text') {
      const pesan = interaction.options.getString('pesan', true);
      await target.send({ content: pesan });
      return interaction.reply({ content: \`Pesan terkirim ke <#\${target.id}>.\`, flags: MessageFlags.Ephemeral });
    }
    if (sub === 'embed') {
      const embed = new EmbedBuilder()
        .setTitle(interaction.options.getString('judul', true))
        .setDescription(interaction.options.getString('deskripsi', true))
        .setColor(interaction.options.getString('warna') || '#5865F2')
        .setTimestamp();
      const gambar = interaction.options.getString('gambar');
      const footer = interaction.options.getString('footer');
      if (gambar) embed.setImage(gambar);
      if (footer) embed.setFooter({ text: footer });
      await target.send({ embeds: [embed] });
      return interaction.reply({ content: \`Embed terkirim ke <#\${target.id}>.\`, flags: MessageFlags.Ephemeral });
    }
  }

  if (interaction.commandName === 'ban') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan') || 'Melanggar aturan';
    const days = interaction.options.getInteger('hapus_hari') || 0;
    await interaction.guild.members.ban(user.id, { reason, deleteMessageSeconds: days * 86400 });
    return interaction.reply({ content: \`\${user.username} berhasil di-ban.\`, flags: MessageFlags.Ephemeral });
  }

  if (interaction.commandName === 'kick') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan') || 'Melanggar aturan';
    const member = await interaction.guild.members.fetch(user.id);
    await member.kick(reason);
    return interaction.reply({ content: \`\${user.username} berhasil di-kick.\`, flags: MessageFlags.Ephemeral });
  }

  if (interaction.commandName === 'timeout') {
    const user = interaction.options.getUser('member', true);
    const mins = interaction.options.getInteger('durasi_menit', true);
    const reason = interaction.options.getString('alasan') || 'Melanggar aturan';
    const member = await interaction.guild.members.fetch(user.id);
    await member.timeout(mins * 60000, reason);
    return interaction.reply({ content: \`\${user.username} di-timeout \${mins} menit.\`, flags: MessageFlags.Ephemeral });
  }

  if (interaction.commandName === 'warn') {
    const user = interaction.options.getUser('member', true);
    const reason = interaction.options.getString('alasan', true);
    cfg.warnings[user.id] = (cfg.warnings[user.id] || 0) + 1;
    saveConfigs(guildConfigs);
    return interaction.reply({ content: \`\${user.username} diberi peringatan ke-\${cfg.warnings[user.id]}: \${reason}\`, flags: MessageFlags.Ephemeral });
  }

  if (interaction.commandName === 'purge') {
    const amount = interaction.options.getInteger('jumlah', true);
    const deleted = await interaction.channel.bulkDelete(amount, true);
    return interaction.reply({ content: \`\${deleted.size} pesan dihapus.\`, flags: MessageFlags.Ephemeral });
  }
});

client.login(process.env.DISCORD_TOKEN);
`;
