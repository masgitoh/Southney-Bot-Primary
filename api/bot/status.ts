import type { IncomingMessage, ServerResponse } from 'node:http';
import { SLASH_COMMANDS_META } from '../_lib/commandDefinitions.js';
import { discordFetch, tryLoadGuildState } from '../_lib/discordRest.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  const tokenConfigured = Boolean(process.env.DISCORD_TOKEN?.trim());
  const publicKeyConfigured = Boolean(process.env.DISCORD_PUBLIC_KEY?.trim());
  const envClientId = process.env.DISCORD_CLIENT_ID?.trim() || null;

  let botTag: string | null = null;
  let botId: string | null = envClientId;
  let botAvatarUrl: string | null = null;
  let connected = false;
  let lastError: string | null = null;
  const guilds: {
    id: string;
    name: string;
    memberCount: number;
    iconUrl: string | null;
    channels: { id: string; name: string; parentName: string | null }[];
  }[] = [];
  const configs: Record<string, unknown> = {};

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

      const rawGuilds = await discordFetch<
        { id: string; name: string; icon: string | null }[]
      >('/users/@me/guilds');

      for (const g of rawGuilds.slice(0, 5)) {
        const rawChannels = await discordFetch<
          { id: string; name: string; type: number; position?: number; parent_id?: string | null }[]
        >(`/guilds/${g.id}/channels`).catch(() => []);

        const categories = new Map(
          rawChannels.filter((c) => c.type === 4).map((c) => [c.id, c.name])
        );
        const textChannels = rawChannels
          .filter((c) => (c.type === 0 || c.type === 5) && c.name !== 'southney-bot-state')
          .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
          .map((c) => ({
            id: c.id,
            name: c.name,
            parentName: c.parent_id ? categories.get(c.parent_id) ?? null : null,
          }));

        guilds.push({
          id: g.id,
          name: g.name,
          memberCount: 0,
          iconUrl: g.icon
            ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128`
            : null,
          channels: textChannels,
        });

        const state = await tryLoadGuildState(g.id);
        const avatarCh = textChannels.find((c) => c.id === state?.avatarLogChannelId);
        const modCh = textChannels.find((c) => c.id === state?.modLogChannelId);

        configs[g.id] = {
          guildId: g.id,
          guildName: g.name,
          avatarLogEnabled: state?.avatarLogEnabled ?? false,
          avatarLogChannelId: state?.avatarLogChannelId ?? null,
          avatarLogChannelName: avatarCh?.name ?? null,
          logGlobalAvatar: state?.logGlobalAvatar ?? true,
          logServerAvatar: state?.logServerAvatar ?? true,
          modLogEnabled: state?.modLogEnabled ?? false,
          modLogChannelId: state?.modLogChannelId ?? null,
          modLogChannelName: modCh?.name ?? null,
          updatedAt: new Date().toISOString(),
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Token Discord tidak valid.';
    }
  }

  const inviteUrl = botId
    ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(botId)}&permissions=1099511753238&scope=bot%20applications.commands`
    : null;

  sendJson(res, 200, {
    runtime: {
      tokenConfigured,
      clientIdConfigured: Boolean(botId),
      publicKeyConfigured,
      connected,
      connecting: false,
      botTag,
      botId,
      botAvatarUrl,
      lastError,
      inviteUrl,
      guilds,
    },
    snapshot: {
      configs,
      moderationCases: [],
      avatarLogs: [],
      sentMessages: [],
      warningsByUser: {},
    },
    commands: SLASH_COMMANDS_META,
    defaultGuildId: guilds[0]?.id ?? 'demo-guild-southney',
  });
}
