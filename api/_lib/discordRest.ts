import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { SLASH_COMMANDS_JSON } from './commandDefinitions.js';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const STATE_CHANNEL_NAME = 'southney-bot-state';

// ASN.1 SPKI prefix for 32-byte Ed25519 public key
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export interface DiscordStateData {
  avatarLogEnabled: boolean;
  avatarLogChannelId: string | null;
  logGlobalAvatar: boolean;
  logServerAvatar: boolean;
  modLogEnabled: boolean;
  modLogChannelId: string | null;
  warnings: Record<string, { reason: string; moderator: string; timestamp: string }[]>;
  // Map of userId -> "globalHash|serverHash"
  avatars: Record<string, string>;
  initializedAvatars: boolean;
}

export const DEFAULT_STATE: DiscordStateData = {
  avatarLogEnabled: false,
  avatarLogChannelId: null,
  logGlobalAvatar: true,
  logServerAvatar: true,
  modLogEnabled: false,
  modLogChannelId: null,
  warnings: {},
  avatars: {},
  initializedAvatars: false,
};

const stateChannelCache = new Map<string, string>();
let cachedBotId: string | null = null;

export async function getBotUserId(): Promise<string> {
  if (cachedBotId) return cachedBotId;
  const me = await discordFetch<{ id: string }>('/users/@me');
  cachedBotId = me.id;
  return me.id;
}

export async function readRawBody(
  req: IncomingMessage & { rawBody?: Buffer }
): Promise<Buffer> {
  if (Buffer.isBuffer(req.rawBody)) {
    return req.rawBody;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export function verifyDiscordSignature(
  rawBody: Buffer,
  signatureHex: string | undefined,
  timestamp: string | undefined,
  publicKeyHex: string | undefined
): boolean {
  const cleanKey = publicKeyHex?.trim().replace(/^["']|["']$/g, '');
  const cleanSig = signatureHex?.trim();
  if (!cleanSig || !timestamp || !cleanKey) return false;
  if (!/^[0-9a-fA-F]{128}$/.test(cleanSig) || !/^[0-9a-fA-F]{64}$/.test(cleanKey)) {
    return false;
  }

  try {
    const publicKeyDer = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(cleanKey, 'hex')]);
    const keyObject = crypto.createPublicKey({
      key: publicKeyDer,
      format: 'der',
      type: 'spki',
    });
    const message = Buffer.concat([Buffer.from(timestamp, 'utf8'), rawBody]);
    return crypto.verify(null, message, keyObject, Buffer.from(cleanSig, 'hex'));
  } catch {
    return false;
  }
}

export function timingSafeTokenMatch(provided: string | undefined, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sanitizeHttpUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

export function parseHexColorInt(raw?: string | null): number {
  if (!raw || typeof raw !== 'string') return 0x5865f2;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return parseInt(cleaned, 16);
  }
  return 0x5865f2;
}

export async function discordFetch<T = unknown>(
  endpoint: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const token = (options.token ?? process.env.DISCORD_TOKEN)?.trim().replace(/^["']|["']$/g, '');
  if (!token) {
    throw new Error('DISCORD_TOKEN belum diatur di Environment Variables.');
  }

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bot ${token}`);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${DISCORD_API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  if (!res.ok) {
    const errMsg =
      json && typeof json === 'object' && 'message' in json
        ? String((json as { message: unknown }).message)
        : `Discord API HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  return json as T;
}

interface DiscordChannel {
  id: string;
  name: string;
  type: number;
}

interface DiscordMessage {
  id: string;
  attachments?: { id: string; filename: string; url: string }[];
}

async function getOrCreateStateChannel(guildId: string): Promise<string> {
  const cached = stateChannelCache.get(guildId);
  if (cached) return cached;

  const [channels, botId] = await Promise.all([
    discordFetch<DiscordChannel[]>(`/guilds/${guildId}/channels`),
    getBotUserId().catch(() => null),
  ]);

  const existing = channels.find((ch) => ch.name === STATE_CHANNEL_NAME && ch.type === 0);
  if (existing) {
    stateChannelCache.set(guildId, existing.id);
    return existing.id;
  }

  const overwrites: { id: string; type: number; allow?: string; deny?: string }[] = [
    {
      id: guildId,
      type: 0,
      deny: '1024',
    },
  ];
  if (botId) {
    // Allow bot explicitly: VIEW_CHANNEL(1024) | SEND_MESSAGES(2048) | ATTACH_FILES(32768) | READ_MESSAGE_HISTORY(65536) = 101376
    overwrites.push({
      id: botId,
      type: 1,
      allow: '101376',
    });
  }

  const created = await discordFetch<DiscordChannel>(`/guilds/${guildId}/channels`, {
    method: 'POST',
    body: JSON.stringify({
      name: STATE_CHANNEL_NAME,
      type: 0,
      topic: 'Penyimpanan state otomatis SouthNey (jangan dihapus).',
      permission_overwrites: overwrites,
    }),
  });
  stateChannelCache.set(guildId, created.id);
  return created.id;
}

export async function tryLoadGuildState(guildId: string): Promise<DiscordStateData | null> {
  try {
    let channelId = stateChannelCache.get(guildId);
    if (!channelId) {
      const channels = await discordFetch<DiscordChannel[]>(`/guilds/${guildId}/channels`);
      const existing = channels.find((ch) => ch.name === STATE_CHANNEL_NAME && ch.type === 0);
      if (!existing) return null;
      channelId = existing.id;
      stateChannelCache.set(guildId, channelId);
    }
    const messages = await discordFetch<DiscordMessage[]>(
      `/channels/${channelId}/messages?limit=5`
    ).catch(() => {
      stateChannelCache.delete(guildId);
      return [] as DiscordMessage[];
    });
    for (const msg of messages) {
      const att = msg.attachments?.find((a) => a.filename === 'state.json');
      if (!att) continue;
      const parsedUrl = new URL(att.url);
      if (
        parsedUrl.protocol === 'https:' &&
        (parsedUrl.hostname.endsWith('discordapp.com') ||
          parsedUrl.hostname.endsWith('discordapp.net'))
      ) {
        const r = await fetch(parsedUrl.toString());
        if (r.ok) {
          const parsed = (await r.json()) as Partial<DiscordStateData>;
          return {
            ...DEFAULT_STATE,
            ...parsed,
            warnings: parsed.warnings ?? {},
            avatars: parsed.avatars ?? {},
          };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function loadGuildState(guildId: string): Promise<{
  stateChannelId: string;
  state: DiscordStateData;
  lastMessageId: string | null;
}> {
  let stateChannelId = await getOrCreateStateChannel(guildId);
  let messages: DiscordMessage[];
  try {
    messages = await discordFetch<DiscordMessage[]>(
      `/channels/${stateChannelId}/messages?limit=5`
    );
  } catch {
    stateChannelCache.delete(guildId);
    stateChannelId = await getOrCreateStateChannel(guildId);
    messages = await discordFetch<DiscordMessage[]>(
      `/channels/${stateChannelId}/messages?limit=5`
    );
  }

  for (const msg of messages) {
    const att = msg.attachments?.find((a) => a.filename === 'state.json');
    if (att) {
      try {
        const parsedUrl = new URL(att.url);
        if (
          parsedUrl.protocol === 'https:' &&
          (parsedUrl.hostname.endsWith('discordapp.com') ||
            parsedUrl.hostname.endsWith('discordapp.net'))
        ) {
          const r = await fetch(parsedUrl.toString());
          if (r.ok) {
            const parsed = (await r.json()) as Partial<DiscordStateData>;
            return {
              stateChannelId,
              lastMessageId: msg.id,
              state: {
                ...DEFAULT_STATE,
                ...parsed,
                warnings: parsed.warnings ?? {},
                avatars: parsed.avatars ?? {},
              },
            };
          }
        }
      } catch {
        // Fallback to default state if corrupted
      }
    }
  }

  return {
    stateChannelId,
    lastMessageId: null,
    state: { ...DEFAULT_STATE, warnings: {}, avatars: {} },
  };
}

export async function saveGuildState(
  stateChannelId: string,
  state: DiscordStateData,
  previousMessageId: string | null
): Promise<void> {
  const form = new FormData();
  form.append(
    'payload_json',
    JSON.stringify({
      content: `SouthNey State · Diperbarui ${new Date().toISOString()}`,
    })
  );
  form.append(
    'files[0]',
    new Blob([JSON.stringify(state)], { type: 'application/json' }),
    'state.json'
  );

  await discordFetch(`/channels/${stateChannelId}/messages`, {
    method: 'POST',
    body: form,
  });

  if (previousMessageId) {
    await discordFetch(`/channels/${stateChannelId}/messages/${previousMessageId}`, {
      method: 'DELETE',
    }).catch(() => {});
  }
}

export function buildAvatarUrl(
  userId: string,
  avatarHash: string | null,
  discriminator = '0',
  guildId?: string,
  guildAvatarHash?: string | null,
  size = 1024
): string {
  if (guildId && guildAvatarHash) {
    const ext = guildAvatarHash.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${userId}/avatars/${guildAvatarHash}.${ext}?size=${size}`;
  }
  if (avatarHash) {
    const ext = avatarHash.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}?size=${size}`;
  }
  const idx = discriminator === '0' ? Number((BigInt(userId) >> 22n) % 6n) : Number(discriminator) % 5;
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

export async function registerSlashCommandsRest(): Promise<{
  ok: true;
  bot: string;
  clientId: string;
  count: number;
  registered: number;
  scope: 'guild' | 'global';
  guildCount: number;
  warning?: string;
}> {
  const me = await discordFetch<{ id: string; username: string }>('/users/@me');
  const clientId = me.id || process.env.DISCORD_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error('DISCORD_CLIENT_ID tidak dapat ditemukan.');
  }

  const explicitGuildId = process.env.DISCORD_GUILD_ID?.trim();
  const targetGuildIds: string[] = [];
  if (explicitGuildId) {
    targetGuildIds.push(explicitGuildId);
  } else {
    const guilds = await discordFetch<{ id: string }[]>('/users/@me/guilds').catch(() => []);
    for (const g of guilds.slice(0, 10)) {
      targetGuildIds.push(g.id);
    }
  }

  let guildSuccessCount = 0;
  let missingAccessSeen = false;

  for (const gId of targetGuildIds) {
    try {
      await discordFetch(`/applications/${clientId}/guilds/${gId}/commands`, {
        method: 'PUT',
        body: JSON.stringify(SLASH_COMMANDS_JSON),
      });
      guildSuccessCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Missing Access')) {
        missingAccessSeen = true;
      } else {
        throw err;
      }
    }
  }

  // Always register global commands as well so new servers get commands too
  await discordFetch(`/applications/${clientId}/commands`, {
    method: 'PUT',
    body: JSON.stringify(SLASH_COMMANDS_JSON),
  });

  let warning: string | undefined;
  if (missingAccessSeen && guildSuccessCount === 0) {
    warning =
      "Bot belum memiliki izin 'applications.commands' di server Anda (gunakan tombol Invite Bot untuk meng-invite ulang dengan scope bot + applications.commands). Command didaftarkan secara global (propagasi hingga 1 jam).";
  }

  return {
    ok: true,
    bot: me.username,
    clientId,
    count: SLASH_COMMANDS_JSON.length,
    registered: SLASH_COMMANDS_JSON.length,
    scope: guildSuccessCount > 0 ? 'guild' : 'global',
    guildCount: guildSuccessCount,
    ...(warning ? { warning } : {}),
  };
}
