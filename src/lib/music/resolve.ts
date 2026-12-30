import { isAllowedArtworkUrl, parseMusicUrl } from './parser';
import type { MusicMetadata } from '@/lib/chat/types';

const MAX_OEMBED_BYTES = 64 * 1024;
const OEMBED_TIMEOUT_MS = 4000;

interface OEmbedPayload {
  title?: unknown;
  author_name?: unknown;
  thumbnail_url?: unknown;
}

const ALLOWED_OEMBED_HOSTS = new Set([
  'open.spotify.com',
  'www.youtube.com',
  'soundcloud.com',
]);

async function fetchJsonSafe(endpoint: string): Promise<OEmbedPayload | null> {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_OEMBED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OEMBED_TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'force-cache',
      next: { revalidate: 3600 },
    });

    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) return null;

    const text = await res.text();
    if (text.length > MAX_OEMBED_BYTES) return null;

    const data = JSON.parse(text) as unknown;
    return data && typeof data === 'object' ? (data as OEmbedPayload) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveMusicMetadata(rawUrl: string): Promise<MusicMetadata | null> {
  const parsed = parseMusicUrl(rawUrl);
  if (!parsed) return null;

  const base: MusicMetadata = {
    platform: parsed.platform,
    platformLabel: parsed.platformLabel,
    originalUrl: parsed.originalUrl,
    embedUrl: parsed.embedUrl,
    title: parsed.fallbackTitle,
    artist: null,
    album: null,
    artworkUrl: null,
    entityType: parsed.entityType,
  };

  if (!parsed.oembedEndpoint) {
    return base;
  }

  const oembed = await fetchJsonSafe(parsed.oembedEndpoint);
  if (!oembed) {
    return base;
  }

  const rawTitle = typeof oembed.title === 'string' ? oembed.title.trim().slice(0, 160) : '';
  const rawAuthor =
    typeof oembed.author_name === 'string' ? oembed.author_name.trim().slice(0, 120) : '';
  const rawThumb = typeof oembed.thumbnail_url === 'string' ? oembed.thumbnail_url.trim() : '';

  return {
    ...base,
    title: rawTitle || base.title,
    artist: rawAuthor || null,
    artworkUrl: isAllowedArtworkUrl(rawThumb) ? rawThumb : null,
  };
}
