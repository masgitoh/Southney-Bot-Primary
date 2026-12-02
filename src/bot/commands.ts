import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

export const slashCommandBuilders = [
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban member dari server beserta alasan dan opsi hapus pesan.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false)
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Member yang akan di-ban').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('alasan').setDescription('Alasan ban').setRequired(false)
    )
    .addIntegerOption((opt) =>
      opt
        .setName('hapus_hari')
        .setDescription('Hapus riwayat pesan 0-7 hari terakhir')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Keluarkan member dari server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDMPermission(false)
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Member yang akan di-kick').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('alasan').setDescription('Alasan kick').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Beri timeout sementara kepada member (dalam menit).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Member yang di-timeout').setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName('durasi_menit')
        .setDescription('Durasi timeout dalam menit (1 - 40320)')
        .setMinValue(1)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('alasan').setDescription('Alasan timeout').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Cabut status timeout dari seorang member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Member yang akan dilepas timeout-nya').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('alasan').setDescription('Alasan pencabutan timeout').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Berikan peringatan resmi kepada member dan catat di log moderasi.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Member yang diberi peringatan').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('alasan').setDescription('Alasan peringatan').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Lihat daftar peringatan seorang member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Member yang ingin diperiksa').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Hapus sejumlah pesan terbaru di channel ini (1-100).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt
        .setName('jumlah')
        .setDescription('Jumlah pesan yang dihapus (1-100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption((opt) =>
      opt.setName('member').setDescription('Filter hanya pesan dari member tertentu').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('say')
    .setDescription('Kirim pesan sebagai bot (teks biasa atau rich embed).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('text')
        .setDescription('Kirim pesan teks biasa sebagai bot.')
        .addStringOption((opt) =>
          opt.setName('pesan').setDescription('Isi pesan teks biasa').setRequired(true)
        )
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Channel tujuan (kosongkan untuk channel saat ini)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('embed')
        .setDescription('Kirim pesan embed sebagai bot.')
        .addStringOption((opt) =>
          opt.setName('judul').setDescription('Judul embed').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('deskripsi').setDescription('Isi deskripsi embed').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('warna').setDescription('Warna hex embed, contoh: #5865F2').setRequired(false)
        )
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Channel tujuan (kosongkan untuk channel saat ini)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('footer').setDescription('Teks footer embed').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('gambar').setDescription('URL gambar utama (https://...)').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('thumbnail').setDescription('URL thumbnail (https://...)').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('pesan_luar').setDescription('Teks biasa di atas embed (opsional)').setRequired(false)
        )
    ),

  new SlashCommandBuilder()
    .setName('avatar-log')
    .setDescription('Konfigurasi channel log saat member mengganti foto profil.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Tentukan text channel untuk mengirim foto profil baru member.')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Text channel tujuan avatar logs')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('log_global')
            .setDescription('Catat pergantian foto profil global Discord (default: true)')
            .setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('log_server')
            .setDescription('Catat pergantian foto profil khusus server (default: true)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('status')
        .setDescription('Lihat konfigurasi channel avatar log saat ini.')
    )
    .addSubcommand((sub) =>
      sub
        .setName('disable')
        .setDescription('Nonaktifkan pengiriman log pergantian foto profil.')
    ),

  new SlashCommandBuilder()
    .setName('mod-log')
    .setDescription('Konfigurasi channel untuk mencatat seluruh aksi moderasi.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Tentukan text channel untuk log moderasi.')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Text channel tujuan log moderasi')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('status').setDescription('Lihat channel log moderasi yang sedang aktif.')
    )
    .addSubcommand((sub) =>
      sub.setName('disable').setDescription('Nonaktifkan log moderasi.')
    ),
];

export const slashCommandsMetadata = [
  {
    name: '/ban',
    category: 'Moderasi',
    permission: 'Ban Members',
    usage: '/ban member:@user [alasan] [hapus_hari]',
    description: 'Ban member secara permanen dan hapus riwayat pesan hingga 7 hari.',
  },
  {
    name: '/kick',
    category: 'Moderasi',
    permission: 'Kick Members',
    usage: '/kick member:@user [alasan]',
    description: 'Keluarkan member dari server.',
  },
  {
    name: '/timeout',
    category: 'Moderasi',
    permission: 'Moderate Members',
    usage: '/timeout member:@user durasi_menit:30 [alasan]',
    description: 'Bisukan member sementara dari chat dan voice channel.',
  },
  {
    name: '/untimeout',
    category: 'Moderasi',
    permission: 'Moderate Members',
    usage: '/untimeout member:@user [alasan]',
    description: 'Lepaskan status timeout member lebih awal.',
  },
  {
    name: '/warn & /warnings',
    category: 'Moderasi',
    permission: 'Moderate Members',
    usage: '/warn member:@user alasan:"..."',
    description: 'Berikan peringatan tercatat dan periksa total pelanggaran member.',
  },
  {
    name: '/purge',
    category: 'Moderasi',
    permission: 'Manage Messages',
    usage: '/purge jumlah:25 [member:@user]',
    description: 'Hapus 1 hingga 100 pesan terbaru sekaligus, bisa difilter per member.',
  },
  {
    name: '/say text',
    category: 'Pesan Bot',
    permission: 'Manage Messages',
    usage: '/say text pesan:"..." [channel:#channel]',
    description: 'Kirim pesan teks biasa sebagai bot ke channel pilihan.',
  },
  {
    name: '/say embed',
    category: 'Pesan Bot',
    permission: 'Manage Messages',
    usage: '/say embed judul:"..." deskripsi:"..." [warna] [channel]',
    description: 'Kirim rich embed sebagai bot dengan warna, gambar, thumbnail, dan footer.',
  },
  {
    name: '/avatar-log set',
    category: 'Member Logs',
    permission: 'Manage Server',
    usage: '/avatar-log set channel:#avatar-logs [log_global] [log_server]',
    description: 'Atur text channel tempat foto profil baru member diposting otomatis.',
  },
  {
    name: '/avatar-log status | disable',
    category: 'Member Logs',
    permission: 'Manage Server',
    usage: '/avatar-log status',
    description: 'Cek status channel avatar log atau nonaktifkan sementara.',
  },
  {
    name: '/mod-log set | status',
    category: 'Moderasi',
    permission: 'Manage Server',
    usage: '/mod-log set channel:#mod-logs',
    description: 'Atur text channel untuk mencatat setiap aksi moderasi.',
  },
];
