import { useState } from 'react';
import { User } from 'lucide-react';
import { BOT_AVATAR_PATH, isSafeDisplayUrl, type EmbedPayload } from '../types/client';

interface DiscordMessagePreviewProps {
  botName?: string;
  botAvatarUrl?: string | null;
  channelName: string;
  mode: 'embed' | 'text';
  content: string;
  embed?: EmbedPayload;
  timestampLabel?: string;
}

function SafeDiscordImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!isSafeDisplayUrl(src) || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[#2B2D31] text-[#949BA4] text-xs ${className}`}
      >
        <User className="w-4 h-4 mr-1.5 opacity-70" />
        <span>Gambar tidak tersedia</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function DiscordMessagePreview({
  botName = 'SentinelBot',
  botAvatarUrl,
  channelName,
  mode,
  content,
  embed,
  timestampLabel = 'Hari ini pukul ' +
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
}: DiscordMessagePreviewProps) {
  const resolvedBotAvatar =
    botAvatarUrl && isSafeDisplayUrl(botAvatarUrl) ? botAvatarUrl : BOT_AVATAR_PATH;
  const accentColor =
    embed?.color && /^#[0-9a-fA-F]{6}$/.test(embed.color) ? embed.color : '#5865F2';

  const hasEmbedContent =
    mode === 'embed' &&
    embed &&
    (embed.title?.trim() ||
      embed.description?.trim() ||
      embed.authorName?.trim() ||
      embed.footerText?.trim() ||
      embed.imageUrl?.trim() ||
      embed.thumbnailUrl?.trim() ||
      (embed.fields && embed.fields.some((f) => f.name.trim() && f.value.trim())));

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#313338] text-[#DBDEE1]">
      <div className="px-4 py-2.5 bg-[#2B2D31] border-b border-[#1E1F22] flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium text-[#F2F3F5]">
          <span className="text-[#80848E] font-mono">#</span>
          <span className="truncate max-w-[220px]">{channelName || 'general'}</span>
        </div>
        <span className="text-[11px] text-[#949BA4] font-mono tabular-nums">
          Discord Preview
        </span>
      </div>

      <div className="p-4 flex items-start gap-3.5">
        <SafeDiscordImage
          src={resolvedBotAvatar}
          alt={botName}
          className="w-10 h-10 rounded-full object-cover shrink-0 bg-[#1E1F22]"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-[15px] text-[#F2F3F5] leading-tight">
              {botName}
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide bg-[#5865F2] text-white leading-none">
              APP
            </span>
            <span className="text-[11px] text-[#949BA4] ml-1 tabular-nums">
              {timestampLabel}
            </span>
          </div>

          {content.trim() ? (
            <p className="mt-1 text-[14px] leading-[1.45] text-[#DBDEE1] whitespace-pre-wrap break-words">
              {content}
            </p>
          ) : mode === 'text' ? (
            <p className="mt-1 text-[13px] italic text-[#949BA4]">
              Ketik isi pesan teks biasa di sebelah kiri untuk melihat pratinjau...
            </p>
          ) : null}

          {hasEmbedContent && embed && (
            <div
              className="mt-2 max-w-[520px] rounded bg-[#2B2D31] p-3.5 grid gap-3"
              style={{ borderLeft: `4px solid ${accentColor}` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  {embed.authorName?.trim() && (
                    <div className="flex items-center gap-2">
                      {embed.authorIconUrl && isSafeDisplayUrl(embed.authorIconUrl) && (
                        <SafeDiscordImage
                          src={embed.authorIconUrl}
                          alt={embed.authorName}
                          className="w-5 h-5 rounded-full object-cover shrink-0"
                        />
                      )}
                      <span className="text-xs font-semibold text-[#F2F3F5]">
                        {embed.authorName}
                      </span>
                    </div>
                  )}

                  {embed.title?.trim() && (
                    <div className="text-[15px] font-semibold text-white leading-snug break-words">
                      {embed.title}
                    </div>
                  )}

                  {embed.description?.trim() && (
                    <div className="text-[13px] leading-[1.45] text-[#DBDEE1] whitespace-pre-wrap break-words">
                      {embed.description}
                    </div>
                  )}
                </div>

                {embed.thumbnailUrl && isSafeDisplayUrl(embed.thumbnailUrl) && (
                  <SafeDiscordImage
                    src={embed.thumbnailUrl}
                    alt="Embed thumbnail"
                    className="w-16 h-16 rounded object-cover shrink-0 bg-[#1E1F22]"
                  />
                )}
              </div>

              {embed.fields && embed.fields.some((f) => f.name.trim() && f.value.trim()) && (
                <div className="grid grid-cols-12 gap-2.5 pt-0.5">
                  {embed.fields
                    .filter((f) => f.name.trim() && f.value.trim())
                    .map((field, idx) => (
                      <div
                        key={idx}
                        className={field.inline ? 'col-span-4 min-w-0' : 'col-span-12 min-w-0'}
                      >
                        <div className="text-xs font-semibold text-white mb-0.5 break-words">
                          {field.name}
                        </div>
                        <div className="text-xs text-[#DBDEE1] whitespace-pre-wrap break-words">
                          {field.value}
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {embed.imageUrl && isSafeDisplayUrl(embed.imageUrl) && (
                <div className="pt-1">
                  <SafeDiscordImage
                    src={embed.imageUrl}
                    alt="Embed main visual"
                    className="w-full max-h-64 rounded object-cover bg-[#1E1F22]"
                  />
                </div>
              )}

              {(embed.footerText?.trim() || embed.showTimestamp) && (
                <div className="text-[11px] text-[#949BA4] flex items-center gap-1.5 pt-0.5">
                  {embed.footerText?.trim() && <span>{embed.footerText}</span>}
                  {embed.footerText?.trim() && embed.showTimestamp && (
                    <span aria-hidden="true">•</span>
                  )}
                  {embed.showTimestamp && <span className="tabular-nums">{timestampLabel}</span>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
