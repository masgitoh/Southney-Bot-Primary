import type { IncomingMessage, ServerResponse } from 'node:http';
import { SLASH_COMMANDS_META } from '../_lib/commandDefinitions.js';
import { discordFetch } from '../_lib/discordRest.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  const tokenConfigured = Boolean(process.env.DISCORD_TOKEN?.trim());
  const envClientId = process.env.DISCORD_CLIENT_ID?.trim() || null;

  let botTag: string | null = null;
  let botId: string | null = envClientId;
  let botAvatarUrl: string | null = null;
  let connected = false;
  let lastError: string | null = null;

  if (tokenConfigured) {
    try {
      const me = await discordFetch<{
        id: string;
        username: string;
        discriminator: string;
        avatar: string | null;
      }>('/users/@me');
      botId = me.id;
      botTag = me.discriminator === '0' ? me.username : `${me.username}#${me.discriminator}`;
      botAvatarUrl = me.avatar
        ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128`
        : null;
      connected = true;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Token Discord tidak valid.';
    }
  }

  const inviteUrl = botId
    ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(botId)}&permissions=1099511627776&scope=bot%20applications.commands`
    : null;

  sendJson(res, 200, {
    runtime: {
      tokenConfigured,
      clientIdConfigured: Boolean(botId),
      connected,
      connecting: false,
      botTag,
      botId,
      botAvatarUrl,
      lastError,
      inviteUrl,
      guilds: [],
    },
    snapshot: {
      configs: {},
      moderationCases: [],
      avatarLogs: [],
      sentMessages: [],
      warningsByUser: {},
    },
    commands: SLASH_COMMANDS_META,
    defaultGuildId: 'demo-guild-sentinel',
  });
}
