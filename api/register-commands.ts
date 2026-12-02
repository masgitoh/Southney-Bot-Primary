import type { IncomingMessage, ServerResponse } from 'node:http';
import { SLASH_COMMANDS_JSON } from './_lib/commandDefinitions.js';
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

  try {
    // Resolve exact Application ID from the token itself if DISCORD_CLIENT_ID is omitted
    const me = await discordFetch<{ id: string; username: string }>('/users/@me');
    const clientId = me.id || process.env.DISCORD_CLIENT_ID?.trim();
    const guildId = process.env.DISCORD_GUILD_ID?.trim();

    if (!clientId) {
      sendJson(res, 400, { error: 'DISCORD_CLIENT_ID tidak dapat ditemukan.' });
      return;
    }

    if (guildId) {
      try {
        await discordFetch(`/applications/${clientId}/guilds/${guildId}/commands`, {
          method: 'PUT',
          body: JSON.stringify(SLASH_COMMANDS_JSON),
        });
        sendJson(res, 200, {
          ok: true,
          bot: me.username,
          registered: SLASH_COMMANDS_JSON.length,
          scope: 'guild',
        });
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!msg.includes('Missing Access')) throw err;
      }
    }

    await discordFetch(`/applications/${clientId}/commands`, {
      method: 'PUT',
      body: JSON.stringify(SLASH_COMMANDS_JSON),
    });

    sendJson(res, 200, {
      ok: true,
      bot: me.username,
      registered: SLASH_COMMANDS_JSON.length,
      scope: 'global',
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mendaftarkan slash commands.',
    });
  }
}
