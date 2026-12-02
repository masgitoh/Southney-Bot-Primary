import { useState, type FormEvent } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { DiscordMessagePreview } from './DiscordMessagePreview';
import {
  formatRelativeTimeId,
  parseApiJson,
  type BotMessageRecord,
  type EmbedPayload,
} from '../types/client';

interface ChannelOption {
  id: string;
  name: string;
  parentName?: string | null;
}

interface EmbedComposerProps {
  guildId: string;
  channels: ChannelOption[];
  botName: string;
  botAvatarUrl: string | null;
  isLiveConnected: boolean;
  sentMessages: BotMessageRecord[];
  onMessageSent: (msg: BotMessageRecord) => void;
}

const PRESET_COLORS = ['#5865F2', '#16A34A', '#D97706', '#DC2626', '#0EA5E9', '#334155'];

export function EmbedComposer({
  guildId,
  channels,
  botName,
  botAvatarUrl,
  isLiveConnected,
  sentMessages,
  onMessageSent,
}: EmbedComposerProps) {
  const [mode, setMode] = useState<'embed' | 'text'>('embed');
  const [channelId, setChannelId] = useState<string>(channels[0]?.id ?? 'demo-ch-announcements');
  const [content, setContent] = useState<string>('');
  const [embed, setEmbed] = useState<EmbedPayload>({
    title: 'Pengumuman Server',
    description:
      'Halo semuanya! Gunakan slash command `/avatar-log set` untuk memilih channel log foto profil member.',
    color: '#5865F2',
    authorName: 'SentinelBot Official',
    authorIconUrl: '',
    footerText: 'Dikirim sebagai Bot',
    thumbnailUrl: '',
    imageUrl: '',
    showTimestamp: true,
    fields: [
      { name: 'Perintah Pesan', value: '`/say text` atau `/say embed`', inline: true },
      { name: 'Status Server', value: 'Aktif & Terpantau', inline: true },
    ],
  });

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedChannel =
    channels.find((c) => c.id === channelId) ?? channels[0] ?? { id: channelId, name: 'general' };

  const handleFieldChange = (idx: number, key: 'name' | 'value' | 'inline', val: string | boolean) => {
    setEmbed((prev) => ({
      ...prev,
      fields: prev.fields.map((f, i) => (i === idx ? { ...f, [key]: val } : f)),
    }));
  };

  const addField = () => {
    if (embed.fields.length >= 10) return;
    setEmbed((prev) => ({
      ...prev,
      fields: [...prev.fields, { name: 'Label Field', value: 'Isi field', inline: true }],
    }));
  };

  const removeField = (idx: number) => {
    setEmbed((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/bot/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guildId,
          channelId: selectedChannel.id,
          mode,
          content,
          embed: mode === 'embed' ? embed : undefined,
        }),
      });
      const data = await parseApiJson<{ message: BotMessageRecord; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim pesan.');
      }
      onMessageSent(data.message);
      setFeedback({
        type: 'ok',
        text: isLiveConnected
          ? `Pesan berhasil dikirim ke Discord #${data.message.channelName}.`
          : `Pesan tersimpan di pratinjau #${data.message.channelName} (mode simulasi).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim pesan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Kirim Pesan sebagai Bot
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Susun pesan rich embed atau teks biasa dan kirim langsung ke channel tujuan, atau gunakan slash command{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /say embed
            </code>{' '}
            dan{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              /say text
            </code>{' '}
            di Discord.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setMode('embed')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'embed'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rich Embed
          </button>
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'text'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Teks Biasa
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Channel Tujuan
              </label>
              <select
                value={selectedChannel.id}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name} {ch.parentName ? `(${ch.parentName})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'embed' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Warna Aksen Embed
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={embed.color ?? '#5865F2'}
                    onChange={(e) => setEmbed((p) => ({ ...p, color: e.target.value }))}
                    className="h-10 w-11 rounded-lg border border-slate-200 cursor-pointer p-1 bg-white shrink-0"
                    aria-label="Pilih warna embed"
                  />
                  <input
                    type="text"
                    value={embed.color ?? '#5865F2'}
                    onChange={(e) => setEmbed((p) => ({ ...p, color: e.target.value }))}
                    className="w-28 h-10 px-3 rounded-lg border border-slate-200 font-mono text-xs text-slate-800 uppercase"
                    maxLength={7}
                  />
                  <div className="hidden sm:flex items-center gap-1.5">
                    {PRESET_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setEmbed((p) => ({ ...p, color: hex }))}
                        className="w-5 h-5 rounded border border-slate-300 transition-transform hover:scale-110"
                        style={{ backgroundColor: hex }}
                        aria-label={`Warna ${hex}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {mode === 'text' ? 'Isi Pesan Teks Biasa' : 'Pesan Luar di Atas Embed (Opsional)'}
            </label>
            <textarea
              rows={mode === 'text' ? 5 : 2}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                mode === 'text'
                  ? 'Tulis pesan teks biasa yang akan dikirim langsung oleh bot...'
                  : 'Contoh: @everyone atau catatan singkat di atas embed...'
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
            />
          </div>

          {mode === 'embed' && (
            <>
              <div className="border-t border-slate-100 pt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Judul Embed
                    </label>
                    <input
                      type="text"
                      value={embed.title ?? ''}
                      onChange={(e) => setEmbed((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Judul pengumuman..."
                      maxLength={256}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Nama Author (Opsional)
                    </label>
                    <input
                      type="text"
                      value={embed.authorName ?? ''}
                      onChange={(e) => setEmbed((p) => ({ ...p, authorName: e.target.value }))}
                      placeholder="Contoh: Tim Moderasi"
                      maxLength={256}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Deskripsi Embed
                  </label>
                  <textarea
                    rows={4}
                    value={embed.description ?? ''}
                    onChange={(e) => setEmbed((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Isi utama embed (mendukung Markdown Discord seperti **bold** dan `code`)..."
                    maxLength={4096}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      URL Gambar Utama (HTTPS)
                    </label>
                    <input
                      type="url"
                      value={embed.imageUrl ?? ''}
                      onChange={(e) => setEmbed((p) => ({ ...p, imageUrl: e.target.value }))}
                      placeholder="https://example.com/banner.png"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      URL Thumbnail (HTTPS)
                    </label>
                    <input
                      type="url"
                      value={embed.thumbnailUrl ?? ''}
                      onChange={(e) => setEmbed((p) => ({ ...p, thumbnailUrl: e.target.value }))}
                      placeholder="https://example.com/icon.png"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]/30 focus:border-[#5865F2]"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">
                      Embed Fields ({embed.fields.length}/10)
                    </span>
                    <button
                      type="button"
                      onClick={addField}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5865F2] hover:text-[#4752C4] whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Field
                    </button>
                  </div>

                  {embed.fields.map((field, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-lg"
                    >
                      <input
                        type="text"
                        value={field.name}
                        onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                        placeholder="Nama field"
                        className="col-span-4 h-9 px-2.5 rounded border border-slate-200 bg-white text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={field.value}
                        onChange={(e) => handleFieldChange(idx, 'value', e.target.value)}
                        placeholder="Nilai field"
                        className="col-span-5 h-9 px-2.5 rounded border border-slate-200 bg-white text-xs text-slate-900"
                      />
                      <label className="col-span-2 flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={field.inline}
                          onChange={(e) => handleFieldChange(idx, 'inline', e.target.checked)}
                          className="rounded border-slate-300 text-[#5865F2]"
                        />
                        Inline
                      </label>
                      <button
                        type="button"
                        onClick={() => removeField(idx)}
                        className="col-span-1 flex items-center justify-center h-8 text-slate-400 hover:text-red-600"
                        aria-label="Hapus field"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Teks Footer
                    </label>
                    <input
                      type="text"
                      value={embed.footerText ?? ''}
                      onChange={(e) => setEmbed((p) => ({ ...p, footerText: e.target.value }))}
                      placeholder="Footer catatan..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900"
                    />
                  </div>
                  <label className="flex items-center gap-2 h-10 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(embed.showTimestamp)}
                      onChange={(e) => setEmbed((p) => ({ ...p, showTimestamp: e.target.checked }))}
                      className="rounded border-slate-300 text-[#5865F2]"
                    />
                    Sertakan Timestamp Otomatis
                  </label>
                </div>
              </div>
            </>
          )}

          {feedback && (
            <div
              className={`text-xs px-3.5 py-2.5 rounded-lg border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              {isLiveConnected
                ? `Target live · #${selectedChannel.name}`
                : `Mode Pratinjau · #${selectedChannel.name}`}
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Mengirim...' : mode === 'embed' ? 'Kirim Embed' : 'Kirim Teks Biasa'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Pratinjau Pesan Discord
            </h3>
            <DiscordMessagePreview
              botName={botName}
              botAvatarUrl={botAvatarUrl}
              channelName={selectedChannel.name}
              mode={mode}
              content={content}
              embed={embed}
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Riwayat Pesan Terkirim ({sentMessages.length})
            </h3>
            {sentMessages.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada pesan yang dikirim melalui bot.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {sentMessages.slice(0, 8).map((item) => (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono text-slate-700 font-medium">
                        #{item.channelName}
                      </span>
                      <span className="tabular-nums">
                        {item.mode === 'embed' ? 'Embed' : 'Teks Biasa'} ·{' '}
                        {formatRelativeTimeId(item.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-800 line-clamp-2">
                      {item.mode === 'embed'
                        ? item.embed?.title || item.embed?.description || item.content
                        : item.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
