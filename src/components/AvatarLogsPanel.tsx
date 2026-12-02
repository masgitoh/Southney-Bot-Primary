import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Hash, RefreshCw, User } from 'lucide-react';
import { DiscordMessagePreview } from './DiscordMessagePreview';
import {
  formatRelativeTimeId,
  isSafeDisplayUrl,
  type AvatarLogEntry,
  type GuildConfig,
} from '../types/client';

interface ChannelOption {
  id: string;
  name: string;
  parentName?: string | null;
}

interface AvatarLogsPanelProps {
  guildId: string;
  config: GuildConfig;
  channels: ChannelOption[];
  logs: AvatarLogEntry[];
  botName: string;
  botAvatarUrl: string | null;
  onConfigUpdated: (next: GuildConfig) => void;
  onSimulatedLog: (entry: AvatarLogEntry) => void;
}

function AvatarImageBox({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!isSafeDisplayUrl(src) || failed) {
    return (
      <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
        <User className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
    />
  );
}

export function AvatarLogsPanel({
  guildId,
  config,
  channels,
  logs,
  botName,
  botAvatarUrl,
  onConfigUpdated,
  onSimulatedLog,
}: AvatarLogsPanelProps) {
  const [selectedChannelId, setSelectedChannelId] = useState(
    config.avatarLogChannelId ?? channels.find((c) => c.name.includes('avatar'))?.id ?? channels[0]?.id ?? ''
  );
  const [enabled, setEnabled] = useState(config.avatarLogEnabled);
  const [logGlobal, setLogGlobal] = useState(config.logGlobalAvatar);
  const [logServer, setLogServer] = useState(config.logServerAvatar);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [simUsername, setSimUsername] = useState('dimas.pratama');
  const [simType, setSimType] = useState<'global' | 'server'>('global');
  const [simulating, setSimulating] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState<string>(logs[0]?.id ?? '');
  const [filterType, setFilterType] = useState<'all' | 'global' | 'server'>('all');

  const filteredLogs = logs.filter((item) => {
    if (filterType === 'all') return true;
    return item.changeType === filterType;
  });

  const activeLog =
    logs.find((l) => l.id === selectedLogId) ?? filteredLogs[0] ?? logs[0] ?? null;

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    const ch = channels.find((c) => c.id === selectedChannelId);

    try {
      const res = await fetch(`/api/bot/config/${encodeURIComponent(guildId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avatarLogEnabled: enabled,
          avatarLogChannelId: ch?.id ?? selectedChannelId,
          avatarLogChannelName: ch?.name ?? 'avatar-logs',
          logGlobalAvatar: logGlobal,
          logServerAvatar: logServer,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi.');
      onConfigUpdated(data.config);
      setSavedNotice(
        enabled
          ? `Tersimpan. Foto profil baru member akan diposting ke #${data.config.avatarLogChannelName}.`
          : 'Konfigurasi tersimpan (Avatar log dalam status nonaktif).'
      );
    } catch (err) {
      setSavedNotice(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      const res = await fetch('/api/bot/avatar-logs/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId,
          username: simUsername,
          displayName: simUsername,
          changeType: simType,
        }),
      });
      const data = await res.json();
      if (res.ok && data.entry) {
        onSimulatedLog(data.entry);
        setSelectedLogId(data.entry.id);
      }
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Member Avatar Change Logs
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Setiap kali member mengganti foto profil Discord maupun avatar server, bot otomatis mengirim foto lama dan foto baru resolusi penuh ke channel yang Anda pilih via slash command{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /avatar-log set
            </code>
            .
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSaveConfig}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Konfigurasi Channel Tujuan (/avatar-log set)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Perubahan di sini tersinkronisasi langsung dengan perintah slash command di Discord.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-700 tabular-nums">
            Status: {config.avatarLogEnabled ? 'Aktif' : 'Nonaktif'}
            {config.avatarLogChannelName ? ` · #${config.avatarLogChannelName}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Text Channel Tujuan
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedChannelId}
                onChange={(e) => setSelectedChannelId(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name} {ch.parentName ? `(${ch.parentName})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-wrap items-center gap-5 h-10">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="rounded border-slate-300 text-[#5865F2]"
              />
              Aktifkan Log
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={logGlobal}
                onChange={(e) => setLogGlobal(e.target.checked)}
                className="rounded border-slate-300 text-[#5865F2]"
              />
              Avatar Global
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={logServer}
                onChange={(e) => setLogServer(e.target.checked)}
                className="rounded border-slate-300 text-[#5865F2]"
              />
              Avatar Server
            </label>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Channel'}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Slash command Discord:{' '}
            <code className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
              /avatar-log set channel:#{channels.find((c) => c.id === selectedChannelId)?.name ?? 'avatar-logs'}
            </code>
          </span>
          {savedNotice && <span className="text-emerald-700 font-medium">{savedNotice}</span>}
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {(['all', 'global', 'server'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterType(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterType === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all' ? 'Semua' : tab === 'global' ? 'Avatar Global' : 'Avatar Server'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={simUsername}
                onChange={(e) => setSimUsername(e.target.value)}
                placeholder="Username member"
                className="w-36 h-9 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-900"
              />
              <select
                value={simType}
                onChange={(e) => setSimType(e.target.value as 'global' | 'server')}
                className="h-9 px-2 rounded-lg border border-slate-200 text-xs text-slate-800 bg-white"
              >
                <option value="global">Global</option>
                <option value="server">Server</option>
              </select>
              <button
                type="button"
                onClick={handleSimulate}
                disabled={simulating}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${simulating ? 'animate-spin' : ''}`} />
                Simulasikan Ganti Foto
              </button>
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-800">
                Belum ada catatan pergantian foto profil
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Klik tombol Simulasikan Ganti Foto atau ubah foto profil member di server Discord yang terhubung.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredLogs.map((entry) => {
                const isSelected = activeLog?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedLogId(entry.id)}
                    className={`w-full text-left p-4 flex items-center justify-between gap-4 transition-colors ${
                      isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex items-center gap-2 shrink-0">
                        <AvatarImageBox
                          src={entry.oldAvatarUrl}
                          alt={`Foto lama ${entry.username}`}
                        />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <AvatarImageBox
                          src={entry.newAvatarUrl}
                          alt={`Foto baru ${entry.username}`}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {entry.displayName}{' '}
                          <span className="font-normal text-slate-500 text-xs">
                            @{entry.username}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                          <span>
                            {entry.changeType === 'global' ? 'Avatar Global' : 'Avatar Server'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            {entry.postedChannelName ? `#${entry.postedChannelName}` : 'Belum dikirim'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatRelativeTimeId(entry.timestamp)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="text-xs font-medium text-[#5865F2] whitespace-nowrap shrink-0">
                      Lihat Post
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Format Postingan di Text Channel
            </h3>
            <span className="text-xs font-mono text-slate-500">
              #{activeLog?.postedChannelName ?? config.avatarLogChannelName ?? 'avatar-logs'}
            </span>
          </div>

          {activeLog ? (
            <DiscordMessagePreview
              botName={botName}
              botAvatarUrl={botAvatarUrl}
              channelName={
                activeLog.postedChannelName ?? config.avatarLogChannelName ?? 'avatar-logs'
              }
              mode="embed"
              content=""
              embed={{
                authorName: `${activeLog.username} (${activeLog.displayName})`,
                authorIconUrl: activeLog.newAvatarUrl,
                title:
                  activeLog.changeType === 'global'
                    ? 'Foto Profil Member Diperbarui'
                    : 'Foto Profil Server Diperbarui',
                description: `@${activeLog.username} baru saja mengganti foto profilnya.`,
                color: '#5865F2',
                thumbnailUrl: activeLog.oldAvatarUrl,
                imageUrl: activeLog.newAvatarUrl,
                footerText: `Avatar Log · ${config.guildName}`,
                showTimestamp: true,
                fields: [
                  {
                    name: 'Tipe Perubahan',
                    value:
                      activeLog.changeType === 'global' ? 'Avatar Global' : 'Avatar Server',
                    inline: true,
                  },
                  {
                    name: 'User ID',
                    value: activeLog.userId,
                    inline: true,
                  },
                ],
              }}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
              Pilih catatan pergantian avatar untuk melihat pratinjau embed.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
