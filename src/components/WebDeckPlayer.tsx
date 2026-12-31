'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Disc3, Radio } from 'lucide-react';

const TRACKS = [
  { title: '505', artist: 'Arctic Monkeys', duration: '04:13', elapsed: '01:24' },
  { title: 'Cinnamon Girl', artist: 'Lana Del Rey', duration: '05:00', elapsed: '02:08' },
  { title: 'Lovers Rock', artist: 'TV Girl', duration: '03:33', elapsed: '00:42' },
  { title: 'Do I Wanna Know?', artist: 'Arctic Monkeys', duration: '04:32', elapsed: '01:51' },
  { title: 'West Coast', artist: 'Lana Del Rey', duration: '04:16', elapsed: '00:57' },
  { title: 'Not Allowed', artist: 'TV Girl', duration: '02:48', elapsed: '01:12' },
];

export default function WebDeckPlayer() {
  const [idx, setIdx] = useState(0);
  const track = TRACKS[idx];

  const prev = () => setIdx((i) => (i - 1 + TRACKS.length) % TRACKS.length);
  const next = () => setIdx((i) => (i + 1) % TRACKS.length);

  return (
    <section className="card-lace crt-strip overflow-hidden border-2 border-[#2c2119] bg-[#1a1512]">
      <div className="flex items-center justify-between border-b border-[#4a3b2e] bg-[#2c2119] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#f4ead2]">
        <span className="inline-flex items-center gap-1.5">
          <Disc3 className="h-3 w-3 animate-spin text-[#4a8fe7]" style={{ animationDuration: '6s' }} />
          webdeck.exe
        </span>
        <span className="inline-flex items-center gap-1 text-[#f26ca7]">
          <Radio className="h-3 w-3" />
          {idx + 1}/{TRACKS.length}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 bg-[#120e0c] px-3 py-3 text-[#f4ead2]">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-bold text-[#e6ecf5]">
            {track.title}
          </p>
          <p className="truncate font-mono text-[10px] text-[#b8a99a]">
            {track.artist}
          </p>
        </div>
        <div className="flex h-6 shrink-0 items-end gap-0.5" aria-hidden="true">
          <span className="eq-bar" />
          <span className="eq-bar" />
          <span className="eq-bar" />
          <span className="eq-bar" />
          <span className="eq-bar" />
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#4a3b2e] bg-[#2c2119] px-3 py-1.5 font-mono text-[10px] text-[#e8dcc2]">
        <span>{track.elapsed} / {track.duration}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prev}
            className="border border-[#5c4a3a] bg-[#1a1512] p-0.5 hover:border-[#4a8fe7] hover:text-[#4a8fe7]"
            aria-label="Previous track"
          >
            <ChevronLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={next}
            className="border border-[#5c4a3a] bg-[#1a1512] p-0.5 hover:border-[#f26ca7] hover:text-[#f26ca7]"
            aria-label="Next track"
          >
            <ChevronRight className="h-3 w-3" />
          </button>
          <Link href="/media" className="ml-1 underline decoration-dotted hover:text-[#f26ca7]">
            deck
          </Link>
        </div>
      </div>
    </section>
  );
}
