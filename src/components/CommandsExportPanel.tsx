import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, RefreshCw } from 'lucide-react';
import { parseApiJson, type BotRuntimeStatus, type SlashCommandMeta } from '../types/client';

interface CommandsExportPanelProps {
  runtime: BotRuntimeStatus;
  commands: SlashCommandMeta[];
  onRefreshStatus: () => Promise<void>;
}

export function CommandsExportPanel({
  runtime,
  commands,
  onRefreshStatus,
}: CommandsExportPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<boolean>(false);
  const [exportFiles, setExportFiles] = useState<{ packageJson: string; indexJs: string } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<'index' | 'pkg' | 'endpoint' | null>(null);

  const interactionsEndpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/api/interactions` : '/api/interactions';

  useEffect(() => {
    fetch('/api/bot/export')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.indexJs && data?.packageJson) {
          setExportFiles(data);
        }
      })
      .catch(() => {});
  }, []);

  const categories = ['Semua', 'Moderasi', 'Pesan Bot', 'Member Logs'];
  const filteredCommands = commands.filter(
    (c) => categoryFilter === 'Semua' || c.category === categoryFilter
  );

  const handleSyncCommands = async () => {
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(false);
    try {
      const res = await fetch('/api/bot/sync-commands', { method: 'POST' });
      const data = await parseApiJson<{
        ok?: boolean;
        count?: number;
        registered?: number;
        scope?: string;
        guildCount?: number;
        warning?: string;
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || 'Gagal menyinkronkan slash commands.');
      const total = data.count ?? data.registered ?? commands.length;
      const scopeLabel =
        data.scope === 'guild'
          ? `Instan ke ${data.guildCount ?? 1} server + Global`
          : 'Global Discord (tunggu hingga 1 jam)';
      setSyncMessage(
        data.warning
          ? `${total} slash commands terdaftar (${scopeLabel}). Catatan: ${data.warning}`
          : `${total} slash commands berhasil didaftarkan (${scopeLabel}).`
      );
      await onRefreshStatus();
    } catch (err) {
      setSyncError(true);
      setSyncMessage(err instanceof Error ? err.message : 'Gagal sinkronisasi.');
    } finally {
      setSyncing(false);
    }
  };

  const handleCopy = async (key: 'index' | 'pkg' | 'endpoint', content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Slash Commands & Ekspor Kode Bot
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Bot ini mendukung HTTP Interactions untuk Vercel (<code className="font-mono text-slate-700">/api/interactions</code>) maupun mode Gateway Express/Node.js mandiri.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {runtime.inviteUrl && (
            <a
              href={runtime.inviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Invite Bot ke Server
            </a>
          )}
          <button
            type="button"
            onClick={handleSyncCommands}
            disabled={syncing || !runtime.tokenConfigured}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Menyinkronkan...' : 'Sync Slash Commands'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <div className="text-xs text-slate-500">Status Koneksi Discord</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            {runtime.connected
              ? `Terhubung sebagai ${runtime.botTag}`
              : runtime.tokenConfigured
              ? 'Menghubungkan...'
              : 'Mode Pratinjau (Token belum diset)'}
          </div>
          {runtime.lastError && (
            <p className="mt-1 text-xs text-red-600">{runtime.lastError}</p>
          )}
        </div>

        <div>
          <div className="text-xs text-slate-500">Konfigurasi Secrets Server</div>
          <div className="mt-1 text-xs font-mono text-slate-800 space-y-0.5">
            <div>DISCORD_TOKEN: {runtime.tokenConfigured ? 'Tersedia' : 'Belum diisi'}</div>
            <div>
              DISCORD_CLIENT_ID: {runtime.clientIdConfigured ? 'Tersedia' : 'Belum diisi'}
            </div>
            <div>
              DISCORD_PUBLIC_KEY: {runtime.publicKeyConfigured ? 'Tersedia' : 'Belum diisi (Wajib untuk Slash Command Vercel)'}
            </div>
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">Wajib untuk Slash Command di Vercel</div>
          <div className="mt-1 text-xs text-slate-700 leading-relaxed">
            Tempel URL ini ke <strong>Discord Developer Portal → General Information → Interactions Endpoint URL</strong> lalu klik <strong>Sync Slash Commands</strong> di kanan atas:
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-mono text-slate-800">
              {interactionsEndpoint}
            </code>
            <button
              type="button"
              onClick={() => handleCopy('endpoint', interactionsEndpoint)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'endpoint' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              Salin
            </button>
          </div>
        </div>
      </div>

      {syncMessage && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs ${
            syncError
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-slate-100 border-slate-200 text-slate-800'
          }`}
        >
          {syncMessage}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Daftar Slash Commands ({filteredCommands.length})
          </h3>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Command</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Izin Minimum</th>
                <th className="py-3 px-4">Contoh Penggunaan</th>
                <th className="py-3 px-4">Fungsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredCommands.map((cmd) => (
                <tr key={cmd.name} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono font-semibold text-[#5865F2] whitespace-nowrap">
                    {cmd.name}
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{cmd.category}</td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{cmd.permission}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                    {cmd.usage}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{cmd.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {exportFiles && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Engine Bot Mandiri (Siap Push ke GitHub)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unduh paket ZIP berisi folder <code className="font-mono text-slate-700">bot-engine/</code> modular (<code className="font-mono text-slate-700">src/commands/*</code>, <code className="font-mono text-slate-700">src/events/*</code>, <code className="font-mono text-slate-700">README.md</code>) tanpa kode dashboard web.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleCopy('pkg', exportFiles.packageJson)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
              >
                {copiedKey === 'pkg' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                Salin package.json
              </button>
              <button
                type="button"
                onClick={() => handleCopy('index', exportFiles.indexJs)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
              >
                {copiedKey === 'index' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                Salin index.js
              </button>
              <a
                href="/api/bot/download-engine"
                download="southney-discord-bot.zip"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Bot Engine (.zip)
              </a>
            </div>
          </div>
          <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
            <code>{exportFiles.indexJs}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
