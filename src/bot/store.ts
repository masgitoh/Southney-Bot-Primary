import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AvatarLogEntry,
  BotMessageRecord,
  BotStateSnapshot,
  GuildConfig,
  ModerationCase,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'bot-state.json');

export const DEFAULT_DEMO_GUILD_ID = 'demo-guild-sentinel';

function createInitialState(): BotStateSnapshot {
  const now = Date.now();
  const iso = (offsetMinutes: number) => new Date(now - offsetMinutes * 60_000).toISOString();

  return {
    configs: {
      [DEFAULT_DEMO_GUILD_ID]: {
        guildId: DEFAULT_DEMO_GUILD_ID,
        guildName: 'Nusantara Dev Hub',
        avatarLogEnabled: true,
        avatarLogChannelId: 'demo-ch-avatar-logs',
        avatarLogChannelName: 'avatar-logs',
        logGlobalAvatar: true,
        logServerAvatar: true,
        modLogEnabled: true,
        modLogChannelId: 'demo-ch-mod-logs',
        modLogChannelName: 'mod-logs',
        updatedAt: iso(15),
      },
    },
    moderationCases: [
      {
        id: 'case-seed-1',
        caseNumber: 1,
        guildId: DEFAULT_DEMO_GUILD_ID,
        action: 'warn',
        targetUserId: '892410552104886312',
        targetUsername: 'raihan.dev',
        moderatorId: '104829104288120934',
        moderatorUsername: 'Moderator',
        reason: 'Promosi link server eksternal tanpa izin di #general.',
        timestamp: iso(140),
        source: 'simulated',
      },
      {
        id: 'case-seed-2',
        caseNumber: 2,
        guildId: DEFAULT_DEMO_GUILD_ID,
        action: 'timeout',
        targetUserId: '741029384756102938',
        targetUsername: 'fajar_k99',
        moderatorId: '104829104288120934',
        moderatorUsername: 'Moderator',
        reason: 'Spam mention berulang di channel diskusi.',
        durationMinutes: 30,
        timestamp: iso(85),
        source: 'simulated',
      },
      {
        id: 'case-seed-3',
        caseNumber: 3,
        guildId: DEFAULT_DEMO_GUILD_ID,
        action: 'purge',
        targetUserId: '000000000000000000',
        targetUsername: '#general',
        moderatorId: '104829104288120934',
        moderatorUsername: 'Moderator',
        reason: 'Membersihkan pesan bot flood.',
        deletedCount: 24,
        timestamp: iso(32),
        source: 'simulated',
      },
    ],
    avatarLogs: [
      {
        id: 'av-seed-1',
        guildId: DEFAULT_DEMO_GUILD_ID,
        userId: '892410552104886312',
        username: 'arya.pratama',
        displayName: 'Arya Pratama',
        changeType: 'global',
        oldAvatarUrl: '/src/assets/images/avatar_member_old_1_1796217573741.jpg',
        newAvatarUrl: '/src/assets/images/avatar_member_new_1_1796217575130.jpg',
        postedChannelId: 'demo-ch-avatar-logs',
        postedChannelName: 'avatar-logs',
        timestamp: iso(18),
        source: 'simulated',
      },
      {
        id: 'av-seed-2',
        guildId: DEFAULT_DEMO_GUILD_ID,
        userId: '663920118472910442',
        username: 'nadia_studio',
        displayName: 'Nadia Studio',
        changeType: 'server',
        oldAvatarUrl: '/src/assets/images/avatar_member_old_2_1796217596760.jpg',
        newAvatarUrl: '/src/assets/images/avatar_member_old_1_1796217573741.jpg',
        postedChannelId: 'demo-ch-avatar-logs',
        postedChannelName: 'avatar-logs',
        timestamp: iso(64),
        source: 'simulated',
      },
    ],
    sentMessages: [
      {
        id: 'msg-seed-1',
        guildId: DEFAULT_DEMO_GUILD_ID,
        channelId: 'demo-ch-announcements',
        channelName: 'announcements',
        mode: 'embed',
        content: '@everyone Pembaruan sistem moderasi dan pencatatan avatar aktif.',
        embed: {
          title: 'Aturan & Pembaruan Server',
          description:
            'Gunakan channel sesuai topik masing-masing. Semua perubahan foto profil member kini tercatat otomatis di #avatar-logs.',
          color: '#5865F2',
          authorName: 'SentinelBot Pengumuman',
          footerText: 'Nusantara Dev Hub · Moderasi Otomatis',
          showTimestamp: true,
          fields: [
            { name: 'Moderasi', value: 'Aktif (/warn, /timeout, /kick, /ban, /purge)', inline: true },
            { name: 'Avatar Logs', value: 'Channel #avatar-logs', inline: true },
          ],
        },
        sentBy: 'Dashboard Admin',
        timestamp: iso(45),
        source: 'simulated',
      },
    ],
    warningsByUser: {
      [`${DEFAULT_DEMO_GUILD_ID}:892410552104886312`]: 1,
    },
  };
}

class BotStore {
  private state: BotStateSnapshot;

  constructor() {
    this.state = this.load();
  }

  private load(): BotStateSnapshot {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<BotStateSnapshot>;
        if (parsed && typeof parsed === 'object' && parsed.configs) {
          return {
            configs: parsed.configs,
            moderationCases: Array.isArray(parsed.moderationCases) ? parsed.moderationCases : [],
            avatarLogs: Array.isArray(parsed.avatarLogs) ? parsed.avatarLogs : [],
            sentMessages: Array.isArray(parsed.sentMessages) ? parsed.sentMessages : [],
            warningsByUser: parsed.warningsByUser ?? {},
          };
        }
      }
    } catch (err) {
      console.error('[BotStore] Failed to load state file, initializing fresh store:', err);
    }
    const fresh = createInitialState();
    this.save(fresh);
    return fresh;
  }

  private save(nextState?: BotStateSnapshot): void {
    const data = nextState ?? this.state;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmpPath = `${STATE_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmpPath, STATE_FILE);
    } catch (err) {
      console.error('[BotStore] Failed to persist state:', err);
    }
  }

  getSnapshot(): BotStateSnapshot {
    return this.state;
  }

  getOrCreateGuildConfig(guildId: string, guildName = 'Discord Server'): GuildConfig {
    if (!this.state.configs[guildId]) {
      this.state.configs[guildId] = {
        guildId,
        guildName,
        avatarLogEnabled: false,
        avatarLogChannelId: null,
        avatarLogChannelName: null,
        logGlobalAvatar: true,
        logServerAvatar: true,
        modLogEnabled: false,
        modLogChannelId: null,
        modLogChannelName: null,
        updatedAt: new Date().toISOString(),
      };
      this.save();
    } else if (guildName && this.state.configs[guildId].guildName !== guildName) {
      this.state.configs[guildId].guildName = guildName;
      this.save();
    }
    return this.state.configs[guildId];
  }

  updateGuildConfig(guildId: string, patch: Partial<GuildConfig>): GuildConfig {
    const existing = this.getOrCreateGuildConfig(guildId, patch.guildName ?? 'Discord Server');
    const updated: GuildConfig = {
      ...existing,
      ...patch,
      guildId,
      updatedAt: new Date().toISOString(),
    };
    this.state.configs[guildId] = updated;
    this.save();
    return updated;
  }

  addModerationCase(input: Omit<ModerationCase, 'id' | 'caseNumber' | 'timestamp'>): ModerationCase {
    const nextNum =
      this.state.moderationCases.reduce((max, item) => Math.max(max, item.caseNumber), 0) + 1;
    const record: ModerationCase = {
      ...input,
      id: `case-${crypto.randomUUID().slice(0, 8)}`,
      caseNumber: nextNum,
      timestamp: new Date().toISOString(),
    };
    this.state.moderationCases.unshift(record);
    if (this.state.moderationCases.length > 200) {
      this.state.moderationCases.length = 200;
    }

    if (input.action === 'warn') {
      const key = `${input.guildId}:${input.targetUserId}`;
      this.state.warningsByUser[key] = (this.state.warningsByUser[key] ?? 0) + 1;
    }
    this.save();
    return record;
  }

  getUserWarnings(guildId: string, userId: string): { count: number; cases: ModerationCase[] } {
    const key = `${guildId}:${userId}`;
    const cases = this.state.moderationCases.filter(
      (c) => c.guildId === guildId && c.targetUserId === userId && c.action === 'warn'
    );
    return {
      count: this.state.warningsByUser[key] ?? cases.length,
      cases,
    };
  }

  addAvatarLog(input: Omit<AvatarLogEntry, 'id' | 'timestamp'>): AvatarLogEntry {
    const entry: AvatarLogEntry = {
      ...input,
      id: `av-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.avatarLogs.unshift(entry);
    if (this.state.avatarLogs.length > 200) {
      this.state.avatarLogs.length = 200;
    }
    this.save();
    return entry;
  }

  addSentMessage(input: Omit<BotMessageRecord, 'id' | 'timestamp'>): BotMessageRecord {
    const entry: BotMessageRecord = {
      ...input,
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.sentMessages.unshift(entry);
    if (this.state.sentMessages.length > 100) {
      this.state.sentMessages.length = 100;
    }
    this.save();
    return entry;
  }
}

export const botStore = new BotStore();
