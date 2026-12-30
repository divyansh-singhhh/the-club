'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Volume2 } from 'lucide-react';
import { formatDurationMs } from '@/lib/chat/helpers';

export default function AudioPlayer({
  src,
  fileName,
  initialDurationMs,
  attachmentId,
}: {
  src?: string | null;
  fileName: string;
  initialDurationMs?: number | null;
  attachmentId: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [durationMs, setDurationMs] = useState(initialDurationMs ?? 0);
  const [rate, setRate] = useState<1 | 1.5>(1);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = rate;
  }, [rate]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !src) return;
    setError(null);
    try {
      if (el.paused) {
        await el.play();
        setPlaying(true);
      } else {
        el.pause();
        setPlaying(false);
      }
    } catch {
      setError('Could not play this audio file.');
      setPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el || !durationMs) return;
    const pct = Number(e.target.value) / 100;
    const targetSec = (pct * durationMs) / 1000;
    el.currentTime = targetSec;
    setCurrentMs(targetSec * 1000);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch('/api/media/signed-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attachment_ids: [attachmentId], download: true }),
      });
      const data = (await res.json()) as { attachments?: Record<string, string> };
      const url = data.attachments?.[attachmentId];
      if (url) {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } finally {
      setDownloading(false);
    }
  };

  const pct = durationMs > 0 ? Math.min(100, (currentMs / durationMs) * 100) : 0;

  return (
    <div className="border border-[#26201a] rounded-md bg-[#fbf8f1] p-2.5 w-full max-w-sm space-y-1.5">
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDurationMs(Math.round(d * 1000));
          }}
          onTimeUpdate={(e) => setCurrentMs(Math.round(e.currentTarget.currentTime * 1000))}
          onEnded={() => {
            setPlaying(false);
            setCurrentMs(0);
          }}
          onError={() => {
            setError('Audio unavailable or link expired.');
            setPlaying(false);
          }}
        />
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          disabled={!src}
          aria-label={playing ? 'Pause audio' : 'Play audio'}
          className="retro-btn w-8 h-8 rounded-full flex items-center justify-center shrink-0 disabled:opacity-50"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-bold truncate">
              <Volume2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{fileName}</span>
            </span>
            <span className="font-mono text-[10px] club-muted shrink-0">
              {formatDurationMs(currentMs)} / {formatDurationMs(durationMs)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={pct}
            onChange={handleSeek}
            aria-label="Seek audio"
            className="w-full h-1.5 accent-[#7a1212] cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={() => setRate((r) => (r === 1 ? 1.5 : 1))}
          className="retro-btn text-[10px] px-1.5 py-1 font-mono shrink-0"
          title="Playback speed"
        >
          {rate}x
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          aria-label="Download audio"
          className="retro-btn p-1.5 shrink-0 disabled:opacity-50"
          title="Download"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>

      {error && <p className="text-[10px] text-[#7a1212] font-bold">{error}</p>}
    </div>
  );
}
