import { useState, type FormEvent } from 'react';
import { Check, Hash, Search, ShieldAlert } from 'lucide-react';
import {
  formatRelativeTimeId,
  type GuildConfig,
  type ModerationActionType,
  type ModerationCase,
} from '../types/client';

interface ChannelOption {
  id: string;
  name: string;
  parentName?: string | null;
}

interface ModerationPanelProps {
  guildId: string;
  config: GuildConfig;
  channels: ChannelOption[];
  cases: ModerationCase[];
  onConfigUpdated: (next: GuildConfig) => void;
  onCaseCreated: (modCase: ModerationCase) => void;
}

const ACTION_LABELS: Record<ModerationActionType, string> = {
  warn: 'Warn',
  timeout: 'Timeout',
  untimeout: 'Untimeout',
  kick: 'Kick',
  ban: 'Ban',
  purge: 'Purge',
};

const ACTION_COLOR_CLASS: Record<ModerationActionType, string> = {
  warn: 'text-amber-700',
  timeout: 'text-orange-700',
  untimeout: 'text-emerald-700',
  kick: 'text-red-700',
  ban: 'text-red-800 font-semibold',
  purge: 'text-[#5865F2]',
};

export function ModerationPanel({
  guildId,
  config,
  channels,
  cases,
  onConfigUpdated,
  onCaseCreated,
}: ModerationPanelProps) {
  const [action, setAction] = useState<ModerationActionType>('warn');
  const [targetUsername, setTargetUsername] = useState('');
  const [reason, setReason] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [deletedCount, setDeletedCount] = useState(20);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [modChannelId, setModChannelId] = useState(
    config.modLogChannelId ?? channels.find((c) => c.name.includes('mod'))?.id ?? channels[0]?.id ?? ''
  );
  const [modLogEnabled, setModLogEnabled] = useState(config.modLogEnabled);
  const [savingConfig, setSavingConfig] = useState(false);

  const [filterAction, setFilterAction] = useState<'all' | ModerationActionType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCases = cases.filter((item) => {
    if (filterAction !== 'all' && item.action !== filterAction) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        item.targetUsername.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        `#${item.caseNumber}`.includes(q)
      );
    }
    return true;
  });

  const handleCreateCase = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetUsername.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/bot/moderation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId,
          action,
          targetUsername: targetUsername.trim(),
          reason: reason.trim() || 'Pelanggaran tata tertib server',
          durationMinutes: action === 'timeout' ? durationMinutes : undefined,
          deletedCount: action === 'purge' ? deletedCount : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat aksi moderasi.');
      onCaseCreated(data.modCase);
      setTargetUsername('');
      setReason('');
      setFeedback(`Kasus #${data.modCase.caseNumber} (${ACTION_LABELS[action]}) tercatat.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menjalankan aksi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveModChannel = async () => {
    setSavingConfig(true);
    const ch = channels.find((c) => c.id === modChannelId);
    try {
      const res = await fetch(`/api/bot/config/${encodeURIComponent(guildId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modLogEnabled,
          modLogChannelId: ch?.id ?? modChannelId,
          modLogChannelName: ch?.name ?? 'mod-logs',
        }),
      });
      const data = await res.json();
      if (res.ok && data.config) {
        onConfigUpdated(data.config);
      }
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Moderasi Server & Audit Kasus
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Kelola peringatan, timeout, kick, ban, dan pembersihan pesan massal via slash commands{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /warn
            </code>
            ,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /timeout
            </code>
            ,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /kick
            </code>
            ,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /ban
            </code>
            , dan{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /purge
            </code>
            .
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleCreateCase}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#5865F2]" />
              <h3 className="text-sm font-semibold text-slate-900">
                Simulasi / Catat Aksi Moderasi
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Jenis Tindakan
              </label>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value as ModerationActionType)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900"
              >
                <option value="warn">Warn (/warn)</option>
                <option value="timeout">Timeout (/timeout)</option>
                <option value="untimeout">Cabut Timeout (/untimeout)</option>
                <option value="kick">Kick (/kick)</option>
                <option value="ban">Ban (/ban)</option>
                <option value="purge">Purge Pesan (/purge)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {action === 'purge' ? 'Target Channel' : 'Username Member'}
              </label>
              <input
                type="text"
                value={targetUsername}
                onChange={(e) => setTargetUsername(e.target.value)}
                placeholder={action === 'purge' ? '#general' : 'contoh: fajar_k99'}
                required
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900"
              />
            </div>

            {action === 'timeout' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Durasi Timeout (Menit)
                </label>
                <input
                  type="number"
                  min={1}
                  max={40320}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                />
              </div>
            )}

            {action === 'purge' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Jumlah Pesan Dihapus (1-100)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={deletedCount}
                  onChange={(e) => setDeletedCount(Number(e.target.value) || 10)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Alasan Moderasi
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Jelaskan alasan tindakan moderasi..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
              />
            </div>

            {feedback && (
              <p className="text-xs text-emerald-700 font-medium">{feedback}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              {submitting ? 'Memproses...' : `Catat ${ACTION_LABELS[action]}`}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Channel Log Moderasi (/mod-log set)
            </h3>
            <div className="relative">
              <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={modChannelId}
                onChange={(e) => setModChannelId(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modLogEnabled}
                  onChange={(e) => setModLogEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-[#5865F2]"
                />
                Aktifkan Mod Log
              </label>
              <button
                type="button"
                onClick={handleSaveModChannel}
                disabled={savingConfig}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800"
              >
                <Check className="w-3.5 h-3.5" />
                {savingConfig ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(['all', 'warn', 'timeout', 'kick', 'ban', 'purge'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterAction(tab)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterAction === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all' ? 'Semua' : ACTION_LABELS[tab]}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari member atau alasan..."
                className="w-full sm:w-56 h-9 pl-8 pr-3 rounded-lg border border-slate-200 text-xs text-slate-900"
              />
            </div>
          </div>

          {filteredCases.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-800">
                Tidak ada kasus moderasi yang cocok
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Ubah filter pencarian atau catat tindakan moderasi baru.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-4 tabular-nums">Kasus</th>
                    <th className="py-3 px-4">Aksi</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Alasan</th>
                    <th className="py-3 px-4">Moderator</th>
                    <th className="py-3 px-4 text-right">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredCases.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        #{item.caseNumber}
                      </td>
                      <td className={`py-3 px-4 font-medium whitespace-nowrap ${ACTION_COLOR_CLASS[item.action]}`}>
                        {ACTION_LABELS[item.action]}
                        {item.durationMinutes ? ` (${item.durationMinutes}m)` : ''}
                        {item.deletedCount ? ` (${item.deletedCount})` : ''}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {item.targetUsername}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {item.reason}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {item.moderatorUsername}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500 tabular-nums whitespace-nowrap">
                        {formatRelativeTimeId(item.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
