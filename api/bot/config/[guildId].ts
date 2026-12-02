import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadGuildState, readRawBody, saveGuildState } from '../../_lib/discordRest.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'PUT') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  try {
    const reqUrl = new URL(req.url ?? '/', 'http://localhost');
    const parts = reqUrl.pathname.split('/').filter(Boolean);
    const guildId = parts[parts.length - 1] ?? '';
    if (!guildId || guildId.length > 64) {
      sendJson(res, 400, { error: 'Guild ID tidak valid.' });
      return;
    }

    const raw = await readRawBody(req);
    const body = JSON.parse(raw.toString('utf8') || '{}') as Record<string, unknown>;

    if (process.env.DISCORD_TOKEN?.trim() && /^\d{15,22}$/.test(guildId)) {
      const { stateChannelId, state, lastMessageId } = await loadGuildState(guildId);
      if (typeof body.avatarLogEnabled === 'boolean') state.avatarLogEnabled = body.avatarLogEnabled;
      if (body.avatarLogChannelId === null || typeof body.avatarLogChannelId === 'string') {
        state.avatarLogChannelId = body.avatarLogChannelId;
      }
      if (typeof body.logGlobalAvatar === 'boolean') state.logGlobalAvatar = body.logGlobalAvatar;
      if (typeof body.logServerAvatar === 'boolean') state.logServerAvatar = body.logServerAvatar;
      if (typeof body.modLogEnabled === 'boolean') state.modLogEnabled = body.modLogEnabled;
      if (body.modLogChannelId === null || typeof body.modLogChannelId === 'string') {
        state.modLogChannelId = body.modLogChannelId;
      }
      await saveGuildState(stateChannelId, state, lastMessageId);
    }

    sendJson(res, 200, {
      ok: true,
      config: {
        guildId,
        guildName: typeof body.guildName === 'string' ? body.guildName : 'Discord Server',
        avatarLogEnabled: Boolean(body.avatarLogEnabled),
        avatarLogChannelId:
          typeof body.avatarLogChannelId === 'string' ? body.avatarLogChannelId : null,
        avatarLogChannelName:
          typeof body.avatarLogChannelName === 'string' ? body.avatarLogChannelName : null,
        logGlobalAvatar: body.logGlobalAvatar !== false,
        logServerAvatar: body.logServerAvatar !== false,
        modLogEnabled: Boolean(body.modLogEnabled),
        modLogChannelId: typeof body.modLogChannelId === 'string' ? body.modLogChannelId : null,
        modLogChannelName:
          typeof body.modLogChannelName === 'string' ? body.modLogChannelName : null,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.',
    });
  }
}
