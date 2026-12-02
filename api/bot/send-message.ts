import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  discordFetch,
  parseHexColorInt,
  readRawBody,
  sanitizeHttpUrl,
} from '../_lib/discordRest.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  try {
    const raw = await readRawBody(req);
    const body = JSON.parse(raw.toString('utf8') || '{}') as Record<string, unknown>;
    const guildId = typeof body.guildId === 'string' ? body.guildId.trim() : 'demo-guild-sentinel';
    const channelId = typeof body.channelId === 'string' ? body.channelId.trim() : '';
    const mode = body.mode === 'text' ? 'text' : 'embed';
    const content = typeof body.content === 'string' ? body.content.slice(0, 2000) : '';

    if (mode === 'text' && !content.trim()) {
      sendJson(res, 400, { error: 'Isi pesan teks tidak boleh kosong.' });
      return;
    }

    let embedPayload: Record<string, unknown> | undefined;
    let clientEmbed: Record<string, unknown> | undefined;

    if (mode === 'embed') {
      const rawEmbed = (body.embed ?? {}) as Record<string, unknown>;
      const title = typeof rawEmbed.title === 'string' ? rawEmbed.title.trim().slice(0, 256) : '';
      const description =
        typeof rawEmbed.description === 'string' ? rawEmbed.description.trim().slice(0, 4096) : '';
      const authorName =
        typeof rawEmbed.authorName === 'string' ? rawEmbed.authorName.trim().slice(0, 256) : '';
      const authorIconUrl = sanitizeHttpUrl(
        typeof rawEmbed.authorIconUrl === 'string' ? rawEmbed.authorIconUrl : undefined
      );
      const footerText =
        typeof rawEmbed.footerText === 'string' ? rawEmbed.footerText.trim().slice(0, 2048) : '';
      const thumbnailUrl = sanitizeHttpUrl(
        typeof rawEmbed.thumbnailUrl === 'string' ? rawEmbed.thumbnailUrl : undefined
      );
      const imageUrl = sanitizeHttpUrl(
        typeof rawEmbed.imageUrl === 'string' ? rawEmbed.imageUrl : undefined
      );
      const showTimestamp = Boolean(rawEmbed.showTimestamp);
      const rawFields = Array.isArray(rawEmbed.fields) ? rawEmbed.fields : [];
      const fields = rawFields
        .filter(
          (f): f is { name: string; value: string; inline?: boolean } =>
            Boolean(f) &&
            typeof (f as Record<string, unknown>).name === 'string' &&
            typeof (f as Record<string, unknown>).value === 'string'
        )
        .map((f) => ({
          name: f.name.trim().slice(0, 256),
          value: f.value.trim().slice(0, 1024),
          inline: Boolean(f.inline),
        }))
        .filter((f) => f.name.length > 0 && f.value.length > 0)
        .slice(0, 25);

      if (!title && !description && fields.length === 0) {
        sendJson(res, 400, { error: 'Embed membutuhkan minimal judul, deskripsi, atau field.' });
        return;
      }

      embedPayload = {
        color: parseHexColorInt(typeof rawEmbed.color === 'string' ? rawEmbed.color : undefined),
        ...(title ? { title } : {}),
        ...(description ? { description } : {}),
        ...(authorName
          ? { author: { name: authorName, ...(authorIconUrl ? { icon_url: authorIconUrl } : {}) } }
          : {}),
        ...(footerText ? { footer: { text: footerText } } : {}),
        ...(thumbnailUrl ? { thumbnail: { url: thumbnailUrl } } : {}),
        ...(imageUrl ? { image: { url: imageUrl } } : {}),
        ...(showTimestamp ? { timestamp: new Date().toISOString() } : {}),
        ...(fields.length > 0 ? { fields } : {}),
      };

      clientEmbed = {
        title,
        description,
        color: typeof rawEmbed.color === 'string' ? rawEmbed.color : '#5865F2',
        authorName,
        authorIconUrl,
        footerText,
        thumbnailUrl,
        imageUrl,
        showTimestamp,
        fields,
      };
    }

    const tokenConfigured = Boolean(process.env.DISCORD_TOKEN?.trim());
    const isRealDiscordChannel = /^\d{15,22}$/.test(channelId);
    let resolvedChannelName = channelId.replace(/^demo-ch-/, '') || 'general';
    let source: 'live' | 'simulated' = 'simulated';

    if (tokenConfigured && isRealDiscordChannel) {
      const chInfo = await discordFetch<{ id: string; name?: string }>(`/channels/${channelId}`);
      resolvedChannelName = chInfo.name ?? channelId;

      await discordFetch(`/channels/${channelId}/messages`, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'text'
            ? { content }
            : {
                ...(content.trim() ? { content } : {}),
                embeds: [embedPayload],
              }
        ),
      });
      source = 'live';
    }

    sendJson(res, 200, {
      ok: true,
      message: {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        guildId,
        channelId: channelId || 'demo-ch-general',
        channelName: resolvedChannelName,
        mode,
        content,
        embed: mode === 'embed' ? clientEmbed : undefined,
        sentBy: 'Dashboard Admin',
        timestamp: new Date().toISOString(),
        source,
      },
    });
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Gagal mengirim pesan bot.',
    });
  }
}
