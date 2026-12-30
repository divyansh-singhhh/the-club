'use client';

import { useState } from 'react';
import { Disc3, ExternalLink, Play, X } from 'lucide-react';
import type { MusicMetadata } from '@/lib/chat/types';
import { isAllowedArtworkUrl, isAllowedMusicEmbedUrl } from '@/lib/music/parser';

const PLATFORM_STYLE: Record<
  MusicMetadata['platform'],
  { bg: string; border: string; label: string }
> = {
  spotify: { bg: 'bg-[#e3efe7]', border: 'border-[#2c6e44]', label: 'Spotify' },
  youtube_music: { bg: 'bg-[#f4e2e0]', border: 'border-[#8f2424]', label: 'YT Music' },
  apple_music: { bg: 'bg-[#f1e1ea]', border: 'border-[#7c294f]', label: 'Apple Music' },
  soundcloud: { bg: 'bg-[#f5e7da]', border: 'border-[#9e471b]', label: 'SoundCloud' },
};

export default function MusicCard({
  metadata,
  sharedBy,
  compact = false,
}: {
  metadata: MusicMetadata;
  sharedBy?: string;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  const canEmbed = isAllowedMusicEmbedUrl(metadata.embedUrl);
  const safeArt = isAllowedArtworkUrl(metadata.artworkUrl) ? metadata.artworkUrl : null;
  const style = PLATFORM_STYLE[metadata.platform] ?? PLATFORM_STYLE.spotify;

  const iframeHeight =
    metadata.platform === 'spotify'
      ? metadata.entityType === 'track'
        ? 152
        : 240
      : metadata.platform === 'apple_music'
      ? metadata.entityType === 'track'
        ? 175
        : 260
      : metadata.platform === 'soundcloud'
      ? 166
      : 210;

  return (
    <div className="border border-[#26201a] rounded-md bg-[#fbf8f1] overflow-hidden max-w-md w-full shadow-[0_2px_0_rgba(38,32,26,0.12)]">
      <div className={`flex items-center gap-3 ${compact ? 'p-2.5' : 'p-3'}`}>
        {safeArt ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={safeArt}
            alt={metadata.title}
            loading="lazy"
            className={`${
              compact ? 'w-12 h-12' : 'w-14 h-14'
            } rounded object-cover border border-[#26201a] shrink-0 bg-[#e6dfd1]`}
          />
        ) : (
          <div
            className={`${
              compact ? 'w-12 h-12' : 'w-14 h-14'
            } rounded border border-[#26201a] ${style.bg} flex items-center justify-center shrink-0`}
          >
            <Disc3 className="w-6 h-6" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${style.bg} ${style.border}`}
            >
              {metadata.platformLabel || style.label}
            </span>
            {metadata.entityType && metadata.entityType !== 'unknown' && (
              <span className="text-[10px] club-muted capitalize">{metadata.entityType}</span>
            )}
          </div>
          <p className="text-xs sm:text-sm font-bold leading-snug truncate" title={metadata.title}>
            {metadata.title}
          </p>
          {(metadata.artist || metadata.album) && (
            <p className="text-[11px] club-muted truncate">
              {[metadata.artist, metadata.album].filter(Boolean).join(' · ')}
            </p>
          )}
          {sharedBy && (
            <p className="text-[10px] club-muted truncate">shared by {sharedBy}</p>
          )}
        </div>
      </div>

      <div className="border-t border-[#d6cec0] bg-[#efe9dc] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
        {canEmbed ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="retro-btn px-2.5 py-1 inline-flex items-center gap-1 font-bold"
          >
            {expanded ? (
              <>
                <X className="w-3 h-3" /> hide player
              </>
            ) : (
              <>
                <Play className="w-3 h-3" /> play preview
              </>
            )}
          </button>
        ) : (
          <span className="club-muted text-[10px]">preview unavailable in-app</span>
        )}

        <a
          href={metadata.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="retro-btn px-2.5 py-1 inline-flex items-center gap-1"
        >
          open <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {expanded && canEmbed && metadata.embedUrl && (
        <div className="border-t border-[#26201a] bg-[#1a1816] animate-fade-in">
          <iframe
            src={metadata.embedUrl}
            title={metadata.title}
            width="100%"
            height={iframeHeight}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
            className="block w-full border-0"
          />
          <p className="px-2.5 py-1 text-[10px] text-[#c7b9b0]">
            Playback depends on {metadata.platformLabel} availability in your region.
          </p>
        </div>
      )}
    </div>
  );
}
