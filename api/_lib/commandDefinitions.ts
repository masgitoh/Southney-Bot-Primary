// Pure JSON Discord Application Command payloads (zero external dependencies for fast Vercel cold starts)
// Option types: 1=SUB_COMMAND, 3=STRING, 4=INTEGER, 5=BOOLEAN, 6=USER, 7=CHANNEL
// Channel types: 0=GUILD_TEXT, 5=GUILD_NEWS/ANNOUNCEMENT
// Permissions: BAN_MEMBERS=4, KICK_MEMBERS=2, MANAGE_MESSAGES=8192, MANAGE_GUILD=32, MODERATE_MEMBERS=1099511627776

export const SLASH_COMMANDS_JSON = [
  {
    name: 'ban',
    description: 'Ban member dari server beserta alasan dan opsi hapus pesan.',
    default_member_permissions: '4',
    dm_permission: false,
    options: [
      { type: 6, name: 'member', description: 'Member yang akan di-ban', required: true },
      { type: 3, name: 'alasan', description: 'Alasan ban', required: false },
      {
        type: 4,
        name: 'hapus_hari',
        description: 'Hapus riwayat pesan 0-7 hari terakhir',
        min_value: 0,
        max_value: 7,
        required: false,
      },
    ],
  },
  {
    name: 'kick',
    description: 'Keluarkan member dari server.',
    default_member_permissions: '2',
    dm_permission: false,
    options: [
      { type: 6, name: 'member', description: 'Member yang akan di-kick', required: true },
      { type: 3, name: 'alasan', description: 'Alasan kick', required: false },
    ],
  },
  {
    name: 'timeout',
    description: 'Beri timeout sementara kepada member (dalam menit).',
    default_member_permissions: '1099511627776',
    dm_permission: false,
    options: [
      { type: 6, name: 'member', description: 'Member yang di-timeout', required: true },
      {
        type: 4,
        name: 'durasi_menit',
        description: 'Durasi timeout dalam menit (1 - 40320)',
        min_value: 1,
        max_value: 40320,
        required: true,
      },
      { type: 3, name: 'alasan', description: 'Alasan timeout', required: false },
    ],
  },
  {
    name: 'untimeout',
    description: 'Cabut status timeout dari seorang member.',
    default_member_permissions: '1099511627776',
    dm_permission: false,
    options: [
      { type: 6, name: 'member', description: 'Member yang akan dilepas timeout-nya', required: true },
      { type: 3, name: 'alasan', description: 'Alasan pencabutan timeout', required: false },
    ],
  },
  {
    name: 'warn',
    description: 'Berikan peringatan resmi kepada member dan catat di log moderasi.',
    default_member_permissions: '1099511627776',
    dm_permission: false,
    options: [
      { type: 6, name: 'member', description: 'Member yang diberi peringatan', required: true },
      { type: 3, name: 'alasan', description: 'Alasan peringatan', required: true },
    ],
  },
  {
    name: 'warnings',
    description: 'Lihat daftar peringatan seorang member.',
    default_member_permissions: '1099511627776',
    dm_permission: false,
    options: [
      { type: 6, name: 'member', description: 'Member yang ingin diperiksa', required: true },
    ],
  },
  {
    name: 'purge',
    description: 'Hapus sejumlah pesan terbaru di channel ini (1-100).',
    default_member_permissions: '8192',
    dm_permission: false,
    options: [
      {
        type: 4,
        name: 'jumlah',
        description: 'Jumlah pesan yang dihapus (1-100)',
        min_value: 1,
        max_value: 100,
        required: true,
      },
      {
        type: 6,
        name: 'member',
        description: 'Filter hanya pesan dari member tertentu',
        required: false,
      },
    ],
  },
  {
    name: 'say',
    description: 'Kirim pesan sebagai bot (teks biasa atau rich embed).',
    default_member_permissions: '8192',
    dm_permission: false,
    options: [
      {
        type: 1,
        name: 'text',
        description: 'Kirim pesan teks biasa sebagai bot.',
        options: [
          { type: 3, name: 'pesan', description: 'Isi pesan teks biasa', required: true },
          {
            type: 7,
            name: 'channel',
            description: 'Channel tujuan (kosongkan untuk channel saat ini)',
            channel_types: [0, 5],
            required: false,
          },
        ],
      },
      {
        type: 1,
        name: 'embed',
        description: 'Kirim pesan embed sebagai bot.',
        options: [
          { type: 3, name: 'judul', description: 'Judul embed', required: true },
          { type: 3, name: 'deskripsi', description: 'Isi deskripsi embed', required: true },
          { type: 3, name: 'warna', description: 'Warna hex embed, contoh: #5865F2', required: false },
          {
            type: 7,
            name: 'channel',
            description: 'Channel tujuan (kosongkan untuk channel saat ini)',
            channel_types: [0, 5],
            required: false,
          },
          { type: 3, name: 'author', description: 'Nama author embed', required: false },
          { type: 3, name: 'footer', description: 'Teks footer embed', required: false },
          { type: 3, name: 'gambar', description: 'URL gambar utama (https://...)', required: false },
          { type: 3, name: 'thumbnail', description: 'URL thumbnail (https://...)', required: false },
          { type: 3, name: 'pesan_luar', description: 'Teks biasa di atas embed (opsional)', required: false },
        ],
      },
    ],
  },
  {
    name: 'avatar-log',
    description: 'Konfigurasi channel log saat member mengganti foto profil.',
    default_member_permissions: '32',
    dm_permission: false,
    options: [
      {
        type: 1,
        name: 'set',
        description: 'Tentukan text channel untuk mengirim foto profil baru member.',
        options: [
          {
            type: 7,
            name: 'channel',
            description: 'Text channel tujuan avatar logs',
            channel_types: [0, 5],
            required: true,
          },
          {
            type: 5,
            name: 'log_global',
            description: 'Catat pergantian foto profil global Discord (default: true)',
            required: false,
          },
          {
            type: 5,
            name: 'log_server',
            description: 'Catat pergantian foto profil khusus server (default: true)',
            required: false,
          },
        ],
      },
      {
        type: 1,
        name: 'status',
        description: 'Lihat konfigurasi channel avatar log saat ini.',
      },
      {
        type: 1,
        name: 'disable',
        description: 'Nonaktifkan pengiriman log pergantian foto profil.',
      },
    ],
  },
  {
    name: 'mod-log',
    description: 'Konfigurasi channel untuk mencatat seluruh aksi moderasi.',
    default_member_permissions: '32',
    dm_permission: false,
    options: [
      {
        type: 1,
        name: 'set',
        description: 'Tentukan text channel untuk log moderasi.',
        options: [
          {
            type: 7,
            name: 'channel',
            description: 'Text channel tujuan log moderasi',
            channel_types: [0, 5],
            required: true,
          },
        ],
      },
      {
        type: 1,
        name: 'status',
        description: 'Lihat channel log moderasi yang sedang aktif.',
      },
      {
        type: 1,
        name: 'disable',
        description: 'Nonaktifkan log moderasi.',
      },
    ],
  },
];

export const SLASH_COMMANDS_META = [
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
