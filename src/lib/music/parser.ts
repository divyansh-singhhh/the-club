export type MusicPlatform = 'spotify' | 'youtube_music' | 'apple_music' | 'soundcloud';

export interface ParsedMusicLink {
  platform: MusicPlatform;
  platformLabel: string;
  originalUrl: string;
  embedUrl: string | null;
  oembedEndpoint: string | null;
  entityType: 'track' | 'album' | 'playlist' | 'episode' | 'video' | 'unknown';
  entityId: string | null;
  fallbackTitle: string;
}

const SPOTIFY_TYPES = new Set(['track', 'album', 'playlist', 'episode', 'show']);
const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_LIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;
const SPOTIFY_ID_RE = /^[a-zA-Z0-9]{10,32}$/;

function safeUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  return match ? match[0].replace(/[.,!?;:)\]]+$/, '') : null;
}

export function parseMusicUrl(raw: string): ParsedMusicLink | null {
  const url = safeUrl(raw);
  if (!url) return null;

  // Normalize to https canonical link
  url.protocol = 'https:';
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const segments = url.pathname.split('/').filter(Boolean);

  // 1. Spotify
  if (host === 'open.spotify.com') {
    // Handle optional locale segment like /intl-en/track/<id>
    const startIdx = segments[0]?.startsWith('intl-') ? 1 : 0;
    const type = segments[startIdx]?.toLowerCase() ?? '';
    const id = segments[startIdx + 1] ?? '';
    if (SPOTIFY_TYPES.has(type) && SPOTIFY_ID_RE.test(id)) {
      const canonical = `https://open.spotify.com/${type}/${id}`;
      return {
        platform: 'spotify',
        platformLabel: 'Spotify',
        originalUrl: canonical,
        embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`,
        oembedEndpoint: `https://open.spotify.com/oembed?url=${encodeURIComponent(canonical)}`,
        entityType: type === 'show' ? 'episode' : (type as ParsedMusicLink['entityType']),
        entityId: id,
        fallbackTitle: `Spotify ${type}`,
      };
    }
    return null;
  }

  // 2. YouTube Music & YouTube
  if (
    host === 'music.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be'
  ) {
    let videoId: string | null = null;
    const listId = url.searchParams.get('list');

    if (host === 'youtu.be') {
      videoId = segments[0] ?? null;
    } else if (segments[0] === 'watch') {
      videoId = url.searchParams.get('v');
    } else if (segments[0] === 'shorts' || segments[0] === 'embed') {
      videoId = segments[1] ?? null;
    }

    if (videoId && YOUTUBE_VIDEO_ID_RE.test(videoId)) {
      const isMusic = host === 'music.youtube.com';
      const canonical = isMusic
        ? `https://music.youtube.com/watch?v=${videoId}`
        : `https://www.youtube.com/watch?v=${videoId}`;
      return {
        platform: 'youtube_music',
        platformLabel: isMusic ? 'YouTube Music' : 'YouTube',
        originalUrl: canonical,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
        oembedEndpoint: `https://www.youtube.com/oembed?url=${encodeURIComponent(
          `https://www.youtube.com/watch?v=${videoId}`
        )}&format=json`,
        entityType: isMusic ? 'track' : 'video',
        entityId: videoId,
        fallbackTitle: isMusic ? 'YouTube Music Track' : 'YouTube Video',
      };
    }

    if (listId && YOUTUBE_LIST_ID_RE.test(listId)) {
      const isMusic = host === 'music.youtube.com';
      const canonical = `${isMusic ? 'https://music.youtube.com' : 'https://www.youtube.com'}/playlist?list=${listId}`;
      return {
        platform: 'youtube_music',
        platformLabel: isMusic ? 'YouTube Music' : 'YouTube',
        originalUrl: canonical,
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        oembedEndpoint: `https://www.youtube.com/oembed?url=${encodeURIComponent(
          `https://www.youtube.com/playlist?list=${listId}`
        )}&format=json`,
        entityType: 'playlist',
        entityId: listId,
        fallbackTitle: 'YouTube Playlist',
      };
    }

    return null;
  }

  // 3. Apple Music
  if (host === 'music.apple.com') {
    // Expected: /<region>/<album|playlist|song>/<slug>/<id>
    if (segments.length >= 3) {
      const kind = segments[1]?.toLowerCase();
      const hasTrackQuery = url.searchParams.get('i');
      const pathSlug = segments[2] ? decodeURIComponent(segments[2]).replace(/-/g, ' ') : '';
      const cleanPath = '/' + segments.map((s) => encodeURIComponent(decodeURIComponent(s))).join('/');
      const query = hasTrackQuery && /^\d+$/.test(hasTrackQuery) ? `?i=${hasTrackQuery}` : '';
      const canonical = `https://music.apple.com${cleanPath}${query}`;
      const entityType: ParsedMusicLink['entityType'] = hasTrackQuery
        ? 'track'
        : kind === 'album'
        ? 'album'
        : kind === 'playlist'
        ? 'playlist'
        : kind === 'song'
        ? 'track'
        : 'unknown';

      return {
        platform: 'apple_music',
        platformLabel: 'Apple Music',
        originalUrl: canonical,
        embedUrl: `https://embed.music.apple.com${cleanPath}${query}`,
        oembedEndpoint: null, // Apple Music has no public unauthenticated oEmbed endpoint
        entityType,
        entityId: hasTrackQuery ?? segments[segments.length - 1] ?? null,
        fallbackTitle: pathSlug ? titleCase(pathSlug) : 'Apple Music Share',
      };
    }
    return null;
  }

  // 4. SoundCloud
  if (host === 'soundcloud.com' || host === 'on.soundcloud.com') {
    const isShort = host === 'on.soundcloud.com';
    const minSegments = isShort ? 1 : 2;
    if (segments.length >= minSegments) {
      const cleanPath = '/' + segments.slice(0, 3).map((s) => encodeURIComponent(decodeURIComponent(s))).join('/');
      const canonical = `https://${isShort ? 'on.soundcloud.com' : 'soundcloud.com'}${cleanPath}`;
      const slugTitle = decodeURIComponent(segments[segments.length - 1] || '').replace(/[-_]+/g, ' ');
      return {
        platform: 'soundcloud',
        platformLabel: 'SoundCloud',
        originalUrl: canonical,
        embedUrl: isShort
          ? null
          : `https://w.soundcloud.com/player/?url=${encodeURIComponent(canonical)}&color=%237a1212&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
        oembedEndpoint: isShort
          ? null
          : `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(canonical)}`,
        entityType: segments[1] === 'sets' ? 'playlist' : 'track',
        entityId: segments[segments.length - 1] ?? null,
        fallbackTitle: slugTitle ? titleCase(slugTitle) : 'SoundCloud Track',
      };
    }
    return null;
  }

  return null;
}

export function isAllowedMusicEmbedUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    const allowedHosts = new Set([
      'open.spotify.com',
      'www.youtube-nocookie.com',
      'embed.music.apple.com',
      'w.soundcloud.com',
    ]);
    return allowedHosts.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isAllowedArtworkUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

function titleCase(str: string): string {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
