import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readRawBody } from '../../_lib/discordRest.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  try {
    const raw = await readRawBody(req);
    const body = JSON.parse(raw.toString('utf8') || '{}') as Record<string, unknown>;
    const guildId = typeof body.guildId === 'string' ? body.guildId : 'demo-guild-sentinel';
    const username =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim().slice(0, 32)
        : 'dimas.dev';
    const changeType = body.changeType === 'server' ? 'server' : 'global';

    sendJson(res, 200, {
      ok: true,
      entry: {
        id: `av-${crypto.randomUUID().slice(0, 8)}`,
        guildId,
        userId: `${Math.floor(100000000000000000 + Math.random() * 800000000000000000)}`,
        username,
        displayName: username,
        changeType,
        oldAvatarUrl: '/src/assets/images/avatar_member_old_1_1796217573741.jpg',
        newAvatarUrl: '/src/assets/images/avatar_member_new_1_1796217575130.jpg',
        postedChannelId: 'demo-ch-avatar-logs',
        postedChannelName: 'avatar-logs',
        timestamp: new Date().toISOString(),
        source: 'simulated',
      },
    });
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Gagal menjalankan simulasi avatar log.',
    });
  }
}
