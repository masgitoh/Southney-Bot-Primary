import 'dotenv/config';
import http from 'node:http';
import { Client, Events, GatewayIntentBits, MessageFlags, Partials } from 'discord.js';
import { handleAvatarLogCommand } from './commands/avatarLog.js';
import { handleModerationCommand } from './commands/moderation.js';
import { handleSayCommand } from './commands/say.js';
import { deploySlashCommands } from './deploy-commands.js';
import { registerAvatarEvents } from './events/avatarUpdate.js';

const PORT = Number(process.env.PORT) || 3000;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
  ],
  partials: [Partials.User, Partials.GuildMember],
});

// Lightweight HTTP healthcheck server so PaaS platforms (Render, Koyeb, Railway, HF Spaces) stay healthy
const healthServer = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        botReady: client.isReady(),
        botTag: client.user?.tag ?? null,
        guilds: client.guilds.cache.size,
      })
    );
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

healthServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[Healthcheck] HTTP server aktif di port ${PORT}`);
});

registerAvatarEvents(client);

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[SentinelBot] Aktif sebagai ${readyClient.user.tag}`);
  try {
    await deploySlashCommands(readyClient.user.id);
  } catch (err) {
    console.warn('[SentinelBot] Peringatan sinkronisasi slash command:', err.message);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || !interaction.guild) return;

  try {
    if (await handleAvatarLogCommand(interaction)) return;
    if (await handleSayCommand(interaction)) return;
    if (await handleModerationCommand(interaction)) return;
  } catch (err) {
    console.error('[Interaction] Error:', err);
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan.';
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: `Gagal: ${msg}`, flags: MessageFlags.Ephemeral }).catch(() => {});
    } else {
      await interaction.reply({ content: `Gagal: ${msg}`, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
});

const token = process.env.DISCORD_TOKEN?.trim();
if (!token) {
  console.error('DISCORD_TOKEN belum diatur di .env / Environment Variables');
  process.exit(1);
}

client.login(token);
