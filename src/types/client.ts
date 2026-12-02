import type {
  AvatarLogEntry,
  BotMessageRecord,
  BotRuntimeStatus,
  BotStateSnapshot,
  EmbedPayload,
  GuildConfig,
  ModerationActionType,
  ModerationCase,
} from '../bot/types';

export type {
  AvatarLogEntry,
  BotMessageRecord,
  BotRuntimeStatus,
  BotStateSnapshot,
  EmbedPayload,
  GuildConfig,
  ModerationActionType,
  ModerationCase,
};

export interface SlashCommandMeta {
  name: string;
  category: string;
  permission: string;
  usage: string;
  description: string;
}

export interface BotStatusResponse {
  runtime: BotRuntimeStatus;
  snapshot: BotStateSnapshot;
  commands: SlashCommandMeta[];
  defaultGuildId: string;
}

export const BOT_AVATAR_PATH = '/src/assets/images/avatar_bot_mascot_1796217596365.jpg';

export const DEMO_CHANNELS = [
  { id: 'demo-ch-announcements', name: 'announcements', parentName: 'Informasi' },
  { id: 'demo-ch-general', name: 'general', parentName: 'Komunitas' },
  { id: 'demo-ch-avatar-logs', name: 'avatar-logs', parentName: 'Member Logs' },
  { id: 'demo-ch-mod-logs', name: 'mod-logs', parentName: 'Moderasi' },
  { id: 'demo-ch-rules', name: 'rules', parentName: 'Informasi' },
];

export function isSafeDisplayUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatRelativeTimeId(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export async function parseApiJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      text ? `Server mengembalikan respons non-JSON (${res.status}): ${text.slice(0, 80)}` : `HTTP ${res.status}`
    );
  }
}
