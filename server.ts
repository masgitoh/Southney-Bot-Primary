import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  discordBotManager,
  normalizeHexColor,
  sanitizeHttpUrl,
} from './src/bot/discordBot.ts';
import { DEFAULT_DEMO_GUILD_ID, botStore } from './src/bot/store.ts';
import { slashCommandsMetadata } from './src/bot/commands.ts';
import { standaloneBotCode, standaloneBotPackageJson } from './src/bot/standaloneTemplate.ts';
import { buildDirectoryZip } from './src/bot/zipBuilder.ts';
import type { EmbedPayload, ModerationActionType } from './src/bot/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_MOD_ACTIONS = new Set<ModerationActionType>([
  'warn',
  'timeout',
  'untimeout',
  'kick',
  'ban',
  'purge',
]);

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  await discordBotManager.startIfConfigured();

  app.get('/api/bot/status', (_req: Request, res: Response) => {
    const runtime = discordBotManager.getRuntimeStatus();
    const snapshot = botStore.getSnapshot();
    res.json({
      runtime,
      snapshot,
      commands: slashCommandsMetadata,
      defaultGuildId: runtime.guilds[0]?.id ?? DEFAULT_DEMO_GUILD_ID,
    });
  });

  app.post('/api/bot/sync-commands', async (_req: Request, res: Response) => {
    try {
      const result = await discordBotManager.syncSlashCommands();
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menyinkronkan slash commands.',
      });
    }
  });

  app.put('/api/bot/config/:guildId', (req: Request, res: Response) => {
    const { guildId } = req.params;
    if (!guildId || typeof guildId !== 'string' || guildId.length > 64) {
      res.status(400).json({ error: 'Guild ID tidak valid.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const patch: Record<string, unknown> = {};

    if (typeof body.guildName === 'string' && body.guildName.trim()) {
      patch.guildName = body.guildName.trim().slice(0, 100);
    }
    if (typeof body.avatarLogEnabled === 'boolean') {
      patch.avatarLogEnabled = body.avatarLogEnabled;
    }
    if (body.avatarLogChannelId === null || typeof body.avatarLogChannelId === 'string') {
      patch.avatarLogChannelId = body.avatarLogChannelId;
    }
    if (body.avatarLogChannelName === null || typeof body.avatarLogChannelName === 'string') {
      patch.avatarLogChannelName = body.avatarLogChannelName?.slice(0, 100) ?? null;
    }
    if (typeof body.logGlobalAvatar === 'boolean') {
      patch.logGlobalAvatar = body.logGlobalAvatar;
    }
    if (typeof body.logServerAvatar === 'boolean') {
      patch.logServerAvatar = body.logServerAvatar;
    }
    if (typeof body.modLogEnabled === 'boolean') {
      patch.modLogEnabled = body.modLogEnabled;
    }
    if (body.modLogChannelId === null || typeof body.modLogChannelId === 'string') {
      patch.modLogChannelId = body.modLogChannelId;
    }
    if (body.modLogChannelName === null || typeof body.modLogChannelName === 'string') {
      patch.modLogChannelName = body.modLogChannelName?.slice(0, 100) ?? null;
    }

    const updated = botStore.updateGuildConfig(guildId, patch);
    res.json({ ok: true, config: updated });
  });

  app.post('/api/bot/send-message', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const guildId = typeof body.guildId === 'string' ? body.guildId.trim() : DEFAULT_DEMO_GUILD_ID;
      const channelId = typeof body.channelId === 'string' ? body.channelId.trim() : 'demo-ch-announcements';
      const mode = body.mode === 'text' ? 'text' : 'embed';
      const content = typeof body.content === 'string' ? body.content.slice(0, 2000) : '';

      let embed: EmbedPayload | undefined;
      if (mode === 'embed') {
        const rawEmbed = (body.embed ?? {}) as Record<string, unknown>;
        const rawFields = Array.isArray(rawEmbed.fields) ? rawEmbed.fields : [];
        embed = {
          title: typeof rawEmbed.title === 'string' ? rawEmbed.title.slice(0, 256) : undefined,
          description:
            typeof rawEmbed.description === 'string'
              ? rawEmbed.description.slice(0, 4096)
              : undefined,
          color: normalizeHexColor(typeof rawEmbed.color === 'string' ? rawEmbed.color : undefined),
          authorName:
            typeof rawEmbed.authorName === 'string'
              ? rawEmbed.authorName.slice(0, 256)
              : undefined,
          authorIconUrl: sanitizeHttpUrl(
            typeof rawEmbed.authorIconUrl === 'string' ? rawEmbed.authorIconUrl : undefined
          ),
          footerText:
            typeof rawEmbed.footerText === 'string'
              ? rawEmbed.footerText.slice(0, 2048)
              : undefined,
          thumbnailUrl: sanitizeHttpUrl(
            typeof rawEmbed.thumbnailUrl === 'string' ? rawEmbed.thumbnailUrl : undefined
          ),
          imageUrl: sanitizeHttpUrl(
            typeof rawEmbed.imageUrl === 'string' ? rawEmbed.imageUrl : undefined
          ),
          showTimestamp: Boolean(rawEmbed.showTimestamp),
          fields: rawFields
            .filter(
              (f): f is { name: string; value: string; inline?: boolean } =>
                Boolean(f) &&
                typeof (f as Record<string, unknown>).name === 'string' &&
                typeof (f as Record<string, unknown>).value === 'string'
            )
            .slice(0, 25)
            .map((f) => ({
              name: f.name.slice(0, 256),
              value: f.value.slice(0, 1024),
              inline: Boolean(f.inline),
            })),
        };

        if (!embed.title?.trim() && !embed.description?.trim() && embed.fields.length === 0) {
          res.status(400).json({ error: 'Embed membutuhkan minimal judul, deskripsi, atau field.' });
          return;
        }
      } else if (!content.trim()) {
        res.status(400).json({ error: 'Isi pesan teks tidak boleh kosong.' });
        return;
      }

      const record = await discordBotManager.sendMessageFromDashboard({
        guildId,
        channelId,
        mode,
        content,
        embed,
      });

      res.json({ ok: true, message: record });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengirim pesan bot.',
      });
    }
  });

  app.post('/api/bot/moderation', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const guildId = typeof body.guildId === 'string' ? body.guildId.trim() : DEFAULT_DEMO_GUILD_ID;
    const action = body.action as ModerationActionType;
    const targetUsername =
      typeof body.targetUsername === 'string' ? body.targetUsername.trim().slice(0, 64) : '';
    const targetUserId =
      typeof body.targetUserId === 'string' && /^\d{15,22}$/.test(body.targetUserId.trim())
        ? body.targetUserId.trim()
        : `${Math.floor(100000000000000000 + Math.random() * 800000000000000000)}`;
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 500)
        : 'Tindakan moderasi dari dashboard';
    const durationMinutes =
      typeof body.durationMinutes === 'number' && Number.isFinite(body.durationMinutes)
        ? Math.max(1, Math.min(40320, Math.round(body.durationMinutes)))
        : undefined;
    const deletedCount =
      typeof body.deletedCount === 'number' && Number.isFinite(body.deletedCount)
        ? Math.max(1, Math.min(100, Math.round(body.deletedCount)))
        : undefined;

    if (!VALID_MOD_ACTIONS.has(action)) {
      res.status(400).json({ error: 'Aksi moderasi tidak dikenal.' });
      return;
    }
    if (!targetUsername) {
      res.status(400).json({ error: 'Username atau target channel wajib diisi.' });
      return;
    }

    const modCase = botStore.addModerationCase({
      guildId,
      action,
      targetUserId,
      targetUsername,
      moderatorId: 'dashboard-admin',
      moderatorUsername: 'Admin Console',
      reason,
      durationMinutes: action === 'timeout' ? durationMinutes ?? 15 : undefined,
      deletedCount: action === 'purge' ? deletedCount ?? 10 : undefined,
      source: 'simulated',
    });

    res.json({ ok: true, modCase });
  });

  app.post('/api/bot/avatar-logs/simulate', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const guildId = typeof body.guildId === 'string' ? body.guildId.trim() : DEFAULT_DEMO_GUILD_ID;
    const cfg = botStore.getOrCreateGuildConfig(guildId);

    const username =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim().slice(0, 32)
        : 'dimas.dev';
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 48)
        : 'Dimas Pratama';
    const changeType = body.changeType === 'server' ? 'server' : 'global';

    const avatarPairs = [
      {
        oldUrl: '/src/assets/images/avatar_member_old_1_1796217573741.jpg',
        newUrl: '/src/assets/images/avatar_member_new_1_1796217575130.jpg',
      },
      {
        oldUrl: '/src/assets/images/avatar_member_old_2_1796217596760.jpg',
        newUrl: '/src/assets/images/avatar_member_old_1_1796217573741.jpg',
      },
    ];
    const selectedPair = avatarPairs[Math.floor(Math.random() * avatarPairs.length)];

    const entry = botStore.addAvatarLog({
      guildId,
      userId: `${Math.floor(100000000000000000 + Math.random() * 800000000000000000)}`,
      username,
      displayName,
      changeType,
      oldAvatarUrl: selectedPair.oldUrl,
      newAvatarUrl: selectedPair.newUrl,
      postedChannelId: cfg.avatarLogEnabled ? cfg.avatarLogChannelId : null,
      postedChannelName: cfg.avatarLogEnabled ? cfg.avatarLogChannelName : null,
      source: 'simulated',
    });

    res.json({ ok: true, entry });
  });

  app.get('/api/bot/export', (_req: Request, res: Response) => {
    res.json({
      packageJson: standaloneBotPackageJson,
      indexJs: standaloneBotCode,
    });
  });

  app.get('/api/bot/download-engine', (_req: Request, res: Response) => {
    const engineDir = path.resolve(process.cwd(), 'bot-engine');
    if (!fs.existsSync(engineDir)) {
      res.status(404).json({ error: 'Direktori bot-engine tidak ditemukan.' });
      return;
    }
    const zipBuffer = buildDirectoryZip(engineDir);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="sentinel-discord-bot.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SentinelBot] Server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[SentinelBot] Fatal startup error:', err);
  process.exit(1);
});
