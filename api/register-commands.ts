import type { IncomingMessage, ServerResponse } from 'node:http';
import { registerSlashCommandsRest, timingSafeTokenMatch } from './_lib/discordRest.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const expectedSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const reqUrl = new URL(req.url ?? '/', 'http://localhost');
  const queryToken = reqUrl.searchParams.get('token') ?? undefined;

  if (!expectedSecret || !timingSafeTokenMatch(bearer ?? queryToken, expectedSecret)) {
    sendJson(res, 401, { error: 'Unauthorized: CRON_SECRET tidak cocok.' });
    return;
  }

  try {
    const result = await registerSlashCommandsRest();
    sendJson(res, 200, result);
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mendaftarkan slash commands.',
    });
  }
}
