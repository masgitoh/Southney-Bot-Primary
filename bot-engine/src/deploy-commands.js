import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { avatarLogBuilder } from './commands/avatarLog.js';
import { moderationBuilders } from './commands/moderation.js';
import { sayBuilder } from './commands/say.js';

export const allCommandBuilders = [
  ...moderationBuilders,
  sayBuilder,
  avatarLogBuilder,
];

export async function deploySlashCommands(clientIdOverride) {
  const token = process.env.DISCORD_TOKEN?.trim();
  const clientId = (clientIdOverride || process.env.DISCORD_CLIENT_ID || '').trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();

  if (!token || !clientId) {
    throw new Error('DISCORD_TOKEN dan DISCORD_CLIENT_ID wajib diisi di .env');
  }

  const rest = new REST({ version: '10' }).setToken(token);
  const body = allCommandBuilders.map((b) => b.toJSON());

  if (guildId) {
    try {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
      console.log(`[Deploy] ${body.length} slash commands didaftarkan ke Guild ${guildId}`);
      return;
    } catch (err) {
      if (err?.code !== 50001) throw err;
      console.warn(
        `[Deploy] Missing Access pada Guild ${guildId} (pastikan bot di-invite dengan scope applications.commands). Beralih ke pendaftaran Global...`
      );
    }
  }

  await rest.put(Routes.applicationCommands(clientId), { body });
  console.log(`[Deploy] ${body.length} slash commands didaftarkan secara Global`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  deploySlashCommands().catch((err) => {
    console.error('[Deploy] Error:', err);
    process.exit(1);
  });
}
