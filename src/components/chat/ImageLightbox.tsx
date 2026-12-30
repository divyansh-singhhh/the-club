'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from 'lucide-react';

export interface LightboxItem {
  id: string;
  src: string;
  caption?: string;
  fileName?: string;
  authorName?: string;
  attachmentId?: string;
}

export default function ImageLightbox({
  items,
  initialIndex,
  onClose,
}: {
  items: LightboxItem[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [downloading, setDownloading] = useState(false);

  const current = items[index];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && items.length > 1) {
        setZoom(1);
        setIndex((i) => (i + 1) % items.length);
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        setZoom(1);
        setIndex((i) => (i - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [items.length, onClose]);

  if (!current) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      let url = current.src;
      if (current.attachmentId) {
        const res = await fetch('/api/media/signed-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attachment_ids: [current.attachmentId], download: true }),
        });
        const data = (await res.json()) as { attachments?: Record<string, string> };
        if (data.attachments?.[current.attachmentId]) {
          url = data.attachments[current.attachmentId];
        }
      }
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.download = current.fileName || 'club-photo';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image viewer"
      className="fixed inset-0 z-50 bg-[#181512]/92 flex flex-col animate-fade-in"
      onClick={onClose}
    >
      {/* Top toolbar */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#3a342e] bg-[#211d19] text-[#f2c9c9]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: '#f2c9c9' }}>
            {current.caption || current.fileName || 'Club photo'}
          </p>
          <p className="text-[11px] truncate" style={{ color: '#c4b6a6' }}>
            {current.authorName ? `by ${current.authorName}` : ''}
            {items.length > 1 ? ` · ${index + 1} / ${items.length}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="retro-btn p-1.5 disabled:opacity-40"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono w-10 text-center" style={{ color: '#f2c9c9' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
            disabled={zoom >= 3}
            aria-label="Zoom in"
            className="retro-btn p-1.5 disabled:opacity-40"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            aria-label="Download image"
            className="retro-btn p-1.5"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="retro-btn p-1.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Image stage */}
      <div
        className="relative flex-1 overflow-auto flex items-center justify-center p-4"
        onClick={onClose}
      >
        {items.length > 1 && (
          <button
            type="button"
            aria-label="Previous image"
            onClick={(e) => {
              e.stopPropagation();
              setZoom(1);
              setIndex((i) => (i - 1 + items.length) % items.length);
            }}
            className="retro-btn fixed left-3 top-1/2 -translate-y-1/2 p-2 z-10"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.src}
          alt={current.caption || current.fileName || 'Club photo'}
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => (z === 1 ? 2 : 1));
          }}
          style={{ transform: `scale(${zoom})` }}
          className={`max-h-[82vh] max-w-[92vw] object-contain rounded border border-[#3a342e] transition-transform duration-200 select-none ${
            zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
          }`}
        />

        {items.length > 1 && (
          <button
            type="button"
            aria-label="Next image"
            onClick={(e) => {
              e.stopPropagation();
              setZoom(1);
              setIndex((i) => (i + 1) % items.length);
            }}
            className="retro-btn fixed right-3 top-1/2 -translate-y-1/2 p-2 z-10"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
