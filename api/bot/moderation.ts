import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readRawBody } from '../_lib/discordRest.js';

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
    const guildId = typeof body.guildId === 'string' ? body.guildId : 'demo-guild-southney';
    const action = typeof body.action === 'string' ? body.action : 'warn';
    const targetUsername =
      typeof body.targetUsername === 'string' ? body.targetUsername.trim().slice(0, 64) : '';
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 500)
        : 'Tindakan moderasi dari dashboard';

    if (!targetUsername) {
      sendJson(res, 400, { error: 'Username atau target channel wajib diisi.' });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      modCase: {
        id: `case-${crypto.randomUUID().slice(0, 8)}`,
        caseNumber: Math.floor(1 + Math.random() * 900),
        guildId,
        action,
        targetUserId: '000000000000000000',
        targetUsername,
        moderatorId: 'dashboard-admin',
        moderatorUsername: 'Admin Console',
        reason,
        durationMinutes:
          typeof body.durationMinutes === 'number' ? body.durationMinutes : undefined,
        deletedCount: typeof body.deletedCount === 'number' ? body.deletedCount : undefined,
        timestamp: new Date().toISOString(),
        source: 'simulated',
      },
    });
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Gagal memproses aksi moderasi.',
    });
  }
}
