import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Code2,
  LayoutDashboard,
  Menu,
  MessageSquarePlus,
  RefreshCw,
  Shield,
  X,
} from 'lucide-react';
import { AvatarLogsPanel } from './components/AvatarLogsPanel';
import { CommandsExportPanel } from './components/CommandsExportPanel';
import { EmbedComposer } from './components/EmbedComposer';
import { ModerationPanel } from './components/ModerationPanel';
import {
  BOT_AVATAR_PATH,
  DEMO_CHANNELS,
  formatRelativeTimeId,
  isSafeDisplayUrl,
  type AvatarLogEntry,
  type BotMessageRecord,
  type BotStatusResponse,
  type GuildConfig,
  type ModerationCase,
} from './types/client';

type TabKey = 'overview' | 'embed' | 'avatar-logs' | 'moderation' | 'commands';

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { key: 'embed', label: 'Pesan & Embed', icon: MessageSquarePlus },
  { key: 'avatar-logs', label: 'Log Foto Profil', icon: Camera },
  { key: 'moderation', label: 'Moderasi', icon: Shield },
  { key: 'commands', label: 'Slash Commands', icon: Code2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [data, setData] = useState<BotStatusResponse | null>(null);
  const [selectedGuildId, setSelectedGuildId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/bot/status');
      if (!res.ok) throw new Error('Gagal memuat status bot dari server.');
      const json = (await res.json()) as BotStatusResponse;
      setData(json);
      setSelectedGuildId((prev) => prev || json.defaultGuildId);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const activeGuildId = selectedGuildId || data?.defaultGuildId || 'demo-guild-sentinel';
  const liveGuild = data?.runtime.guilds.find((g) => g.id === activeGuildId);

  const channels = liveGuild?.channels.length
    ? liveGuild.channels
    : DEMO_CHANNELS;

  const activeConfig: GuildConfig = data?.snapshot.configs[activeGuildId] ?? {
    guildId: activeGuildId,
    guildName: liveGuild?.name ?? 'Nusantara Dev Hub',
    avatarLogEnabled: true,
    avatarLogChannelId: 'demo-ch-avatar-logs',
    avatarLogChannelName: 'avatar-logs',
    logGlobalAvatar: true,
    logServerAvatar: true,
    modLogEnabled: true,
    modLogChannelId: 'demo-ch-mod-logs',
    modLogChannelName: 'mod-logs',
    updatedAt: new Date().toISOString(),
  };

  const guildAvatarLogs = (data?.snapshot.avatarLogs ?? []).filter(
    (item) => item.guildId === activeGuildId
  );
  const guildModCases = (data?.snapshot.moderationCases ?? []).filter(
    (item) => item.guildId === activeGuildId
  );
  const guildSentMessages = (data?.snapshot.sentMessages ?? []).filter(
    (item) => item.guildId === activeGuildId
  );

  const handleConfigUpdated = (next: GuildConfig) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        snapshot: {
          ...prev.snapshot,
          configs: {
            ...prev.snapshot.configs,
            [next.guildId]: next,
          },
        },
      };
    });
  };

  const handleMessageSent = (msg: BotMessageRecord) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        snapshot: {
          ...prev.snapshot,
          sentMessages: [msg, ...prev.snapshot.sentMessages],
        },
      };
    });
  };

  const handleSimulatedAvatarLog = (entry: AvatarLogEntry) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        snapshot: {
          ...prev.snapshot,
          avatarLogs: [entry, ...prev.snapshot.avatarLogs],
        },
      };
    });
  };

  const handleCaseCreated = (modCase: ModerationCase) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        snapshot: {
          ...prev.snapshot,
          moderationCases: [modCase, ...prev.snapshot.moderationCases],
        },
      };
    });
  };

  const botName = data?.runtime.botTag?.split('#')[0] ?? 'SentinelBot';
  const botAvatarUrl = data?.runtime.botAvatarUrl ?? BOT_AVATAR_PATH;
  const activeTabLabel = NAV_ITEMS.find((n) => n.key === activeTab)?.label ?? 'Ringkasan';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3">
          <img
            src={isSafeDisplayUrl(botAvatarUrl) ? botAvatarUrl : BOT_AVATAR_PATH}
            alt="SentinelBot"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
          />
          <span className="font-semibold text-base tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            SentinelBot
          </span>
        </div>

        <div className="p-4 border-b border-slate-100">
          <label className="block text-[11px] font-medium text-slate-500 mb-1.5">
            Server Discord Aktif
          </label>
          <select
            value={activeGuildId}
            onChange={(e) => setSelectedGuildId(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30"
          >
            {data?.runtime.guilds.length ? (
              data.runtime.guilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.memberCount} member)
                </option>
              ))
            ) : (
              <option value="demo-guild-sentinel">Nusantara Dev Hub (Simulasi)</option>
            )}
          </select>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#5865F2]/10 text-[#4752C4]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-800">
            {data?.runtime.connected ? 'Bot Terhubung' : 'Mode Pratinjau Lokal'}
          </div>
          <div className="truncate">
            {data?.runtime.connected
              ? data.runtime.botTag
              : 'Set DISCORD_TOKEN di Secrets untuk live'}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-semibold text-base text-slate-900">SentinelBot</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Tutup menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.key);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-[#5865F2]/10 text-[#4752C4]'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900 truncate">
                {activeConfig.guildName}
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{activeTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('embed')}
              className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Buat Embed
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="h-24 rounded-xl bg-slate-200/70 animate-pulse" />
              <div className="h-64 rounded-xl bg-slate-200/70 animate-pulse" />
            </div>
          ) : error ? (
            <div className="bg-white border border-red-200 rounded-xl p-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-red-800">
                  Tidak dapat memuat status server
                </h2>
                <p className="text-xs text-red-600 mt-1">{error}</p>
              </div>
              <button
                type="button"
                onClick={loadStatus}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
                    <div>
                      <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
                        Pusat Kontrol Bot Moderasi, Embed & Log Avatar
                      </h1>
                      <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
                        Atur moderasi server, kirim pesan teks biasa atau rich embed atas nama bot, dan pantau perubahan foto profil member di channel pilihan Anda.
                      </p>
                    </div>
                  </div>

                  {/* 4-column summary strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Channel Avatar Log</div>
                      <div className="mt-2 text-lg font-semibold text-slate-900 font-mono truncate">
                        {activeConfig.avatarLogEnabled && activeConfig.avatarLogChannelName
                          ? `#${activeConfig.avatarLogChannelName}`
                          : 'Belum diatur'}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {activeConfig.avatarLogEnabled ? 'Aktif via /avatar-log set' : 'Nonaktif'}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Total Log Foto Profil</div>
                      <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                        {guildAvatarLogs.length}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Global & Avatar Server
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Total Kasus Moderasi</div>
                      <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                        {guildModCases.length}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Channel #{activeConfig.modLogChannelName ?? 'mod-logs'}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Pesan Bot Terkirim</div>
                      <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                        {guildSentMessages.length}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Embed & Teks Biasa
                      </div>
                    </div>
                  </div>

                  {/* Two-column activity digest */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Perubahan Foto Profil Terbaru
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('avatar-logs')}
                          className="text-xs font-medium text-[#5865F2] hover:text-[#4752C4] whitespace-nowrap shrink-0"
                        >
                          Kelola Avatar Logs
                        </button>
                      </div>
                      {guildAvatarLogs.length === 0 ? (
                        <p className="p-6 text-xs text-slate-500">
                          Belum ada perubahan avatar yang tercatat.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {guildAvatarLogs.slice(0, 4).map((av) => (
                            <div
                              key={av.id}
                              className="p-4 flex items-center justify-between gap-4"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={
                                    isSafeDisplayUrl(av.newAvatarUrl)
                                      ? av.newAvatarUrl
                                      : BOT_AVATAR_PATH
                                  }
                                  alt={av.username}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-slate-900 truncate">
                                    {av.displayName}
                                  </div>
                                  <div className="text-xs text-slate-500 truncate">
                                    @{av.username} ·{' '}
                                    {av.changeType === 'global' ? 'Global' : 'Server'} ·{' '}
                                    #{av.postedChannelName ?? 'avatar-logs'}
                                  </div>
                                </div>
                              </div>
                              <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                                {formatRelativeTimeId(av.timestamp)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Aksi Moderasi Terbaru
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('moderation')}
                          className="text-xs font-medium text-[#5865F2] hover:text-[#4752C4] whitespace-nowrap shrink-0"
                        >
                          Buka Moderasi
                        </button>
                      </div>
                      {guildModCases.length === 0 ? (
                        <p className="p-6 text-xs text-slate-500">
                          Belum ada kasus moderasi tercatat.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {guildModCases.slice(0, 4).map((mc) => (
                            <div
                              key={mc.id}
                              className="p-4 flex items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  <span className="font-mono text-slate-500 mr-1.5 tabular-nums">
                                    #{mc.caseNumber}
                                  </span>
                                  {mc.action.toUpperCase()} · {mc.targetUsername}
                                </div>
                                <div className="text-xs text-slate-500 truncate mt-0.5">
                                  {mc.reason}
                                </div>
                              </div>
                              <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                                {formatRelativeTimeId(mc.timestamp)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'embed' && (
                <EmbedComposer
                  guildId={activeGuildId}
                  channels={channels}
                  botName={botName}
                  botAvatarUrl={botAvatarUrl}
                  isLiveConnected={Boolean(data?.runtime.connected)}
                  sentMessages={guildSentMessages}
                  onMessageSent={handleMessageSent}
                />
              )}

              {activeTab === 'avatar-logs' && (
                <AvatarLogsPanel
                  guildId={activeGuildId}
                  config={activeConfig}
                  channels={channels}
                  logs={guildAvatarLogs}
                  botName={botName}
                  botAvatarUrl={botAvatarUrl}
                  onConfigUpdated={handleConfigUpdated}
                  onSimulatedLog={handleSimulatedAvatarLog}
                />
              )}

              {activeTab === 'moderation' && (
                <ModerationPanel
                  guildId={activeGuildId}
                  config={activeConfig}
                  channels={channels}
                  cases={guildModCases}
                  onConfigUpdated={handleConfigUpdated}
                  onCaseCreated={handleCaseCreated}
                />
              )}

              {activeTab === 'commands' && data && (
                <CommandsExportPanel
                  runtime={data.runtime}
                  commands={data.commands}
                  onRefreshStatus={loadStatus}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
