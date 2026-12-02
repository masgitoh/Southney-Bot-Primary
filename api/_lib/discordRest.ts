import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const STATE_CHANNEL_NAME = 'sentinel-bot-state';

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

export async function readRawBody(req: IncomingMessage): Promise<Buffer> {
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
  if (!signatureHex || !timestamp || !publicKeyHex) return false;
  if (!/^[0-9a-fA-F]{128}$/.test(signatureHex) || !/^[0-9a-fA-F]{64}$/.test(publicKeyHex)) {
    return false;
  }

  try {
    const publicKeyDer = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyHex, 'hex')]);
    const keyObject = crypto.createPublicKey({
      key: publicKeyDer,
      format: 'der',
      type: 'spki',
    });
    const message = Buffer.concat([Buffer.from(timestamp, 'utf8'), rawBody]);
    return crypto.verify(null, message, keyObject, Buffer.from(signatureHex, 'hex'));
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
  const token = options.token ?? process.env.DISCORD_TOKEN?.trim();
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
  const channels = await discordFetch<DiscordChannel[]>(`/guilds/${guildId}/channels`);
  const existing = channels.find((ch) => ch.name === STATE_CHANNEL_NAME && ch.type === 0);
  if (existing) return existing.id;

  // Create private channel hidden from @everyone (permission overwrite id = guildId, deny VIEW_CHANNEL = 1024)
  const created = await discordFetch<DiscordChannel>(`/guilds/${guildId}/channels`, {
    method: 'POST',
    body: JSON.stringify({
      name: STATE_CHANNEL_NAME,
      type: 0,
      topic: 'Penyimpanan state otomatis SentinelBot (jangan dihapus).',
      permission_overwrites: [
        {
          id: guildId,
          type: 0,
          deny: '1024',
        },
      ],
    }),
  });
  return created.id;
}

export async function tryLoadGuildState(guildId: string): Promise<DiscordStateData | null> {
  try {
    const channels = await discordFetch<DiscordChannel[]>(`/guilds/${guildId}/channels`);
    const existing = channels.find((ch) => ch.name === STATE_CHANNEL_NAME && ch.type === 0);
    if (!existing) return null;
    const messages = await discordFetch<DiscordMessage[]>(
      `/channels/${existing.id}/messages?limit=5`
    );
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
  const stateChannelId = await getOrCreateStateChannel(guildId);
  const messages = await discordFetch<DiscordMessage[]>(
    `/channels/${stateChannelId}/messages?limit=5`
  );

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
      content: `SentinelBot State · Diperbarui ${new Date().toISOString()}`,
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
