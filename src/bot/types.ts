export type ModerationActionType = 'warn' | 'timeout' | 'untimeout' | 'kick' | 'ban' | 'purge';

export interface GuildConfig {
  guildId: string;
  guildName: string;
  avatarLogEnabled: boolean;
  avatarLogChannelId: string | null;
  avatarLogChannelName: string | null;
  logGlobalAvatar: boolean;
  logServerAvatar: boolean;
  modLogEnabled: boolean;
  modLogChannelId: string | null;
  modLogChannelName: string | null;
  updatedAt: string;
}

export interface ModerationCase {
  id: string;
  caseNumber: number;
  guildId: string;
  action: ModerationActionType;
  targetUserId: string;
  targetUsername: string;
  moderatorId: string;
  moderatorUsername: string;
  reason: string;
  durationMinutes?: number;
  deletedCount?: number;
  timestamp: string;
  source: 'live' | 'simulated';
}

export interface AvatarLogEntry {
  id: string;
  guildId: string;
  userId: string;
  username: string;
  displayName: string;
  changeType: 'global' | 'server';
  oldAvatarUrl: string;
  newAvatarUrl: string;
  postedChannelId: string | null;
  postedChannelName: string | null;
  timestamp: string;
  source: 'live' | 'simulated';
}

export interface EmbedFieldInput {
  name: string;
  value: string;
  inline: boolean;
}

export interface EmbedPayload {
  title?: string;
  description?: string;
  color?: string;
  authorName?: string;
  authorIconUrl?: string;
  footerText?: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  showTimestamp?: boolean;
  fields: EmbedFieldInput[];
}

export interface BotMessageRecord {
  id: string;
  guildId: string;
  channelId: string;
  channelName: string;
  mode: 'embed' | 'text';
  content: string;
  embed?: EmbedPayload;
  sentBy: string;
  timestamp: string;
  source: 'live' | 'simulated';
}

export interface DiscordChannelSummary {
  id: string;
  name: string;
  parentName: string | null;
}

export interface DiscordGuildSummary {
  id: string;
  name: string;
  memberCount: number;
  iconUrl: string | null;
  channels: DiscordChannelSummary[];
}

export interface BotRuntimeStatus {
  tokenConfigured: boolean;
  clientIdConfigured: boolean;
  publicKeyConfigured?: boolean;
  connected: boolean;
  connecting: boolean;
  botTag: string | null;
  botId: string | null;
  botAvatarUrl: string | null;
  lastError: string | null;
  inviteUrl: string | null;
  guilds: DiscordGuildSummary[];
}

export interface BotStateSnapshot {
  configs: Record<string, GuildConfig>;
  moderationCases: ModerationCase[];
  avatarLogs: AvatarLogEntry[];
  sentMessages: BotMessageRecord[];
  warningsByUser: Record<string, number>;
}
