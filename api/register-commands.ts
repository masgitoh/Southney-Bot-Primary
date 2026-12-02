import type { IncomingMessage, ServerResponse } from 'node:http';
import { slashCommandBuilders } from '../src/bot/commands.js';
import { discordFetch, timingSafeTokenMatch } from './_lib/discordRest.js';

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

  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  if (!clientId) {
    sendJson(res, 400, { error: 'DISCORD_CLIENT_ID belum diatur di Environment Variables.' });
    return;
  }

  try {
    const body = slashCommandBuilders.map((b) => b.toJSON());

    if (guildId) {
      try {
        await discordFetch(`/applications/${clientId}/guilds/${guildId}/commands`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        sendJson(res, 200, { ok: true, registered: body.length, scope: 'guild' });
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!msg.includes('Missing Access')) throw err;
      }
    }

    await discordFetch(`/applications/${clientId}/commands`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });

    sendJson(res, 200, {
      ok: true,
      registered: body.length,
      scope: 'global',
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mendaftarkan slash commands.',
    });
  }
}
