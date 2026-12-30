'use client';

import { useEffect, useState } from 'react';
import { Image as ImageIcon, Music2, Volume2, X } from 'lucide-react';
import type { AttachmentRecord, MusicMetadata } from '@/lib/chat/types';
import MusicCard from './MusicCard';
import AudioPlayer from './AudioPlayer';
import type { LightboxItem } from './ImageLightbox';

type Tab = 'images' | 'audio' | 'music';

export default function MediaGalleryDrawer({
  conversationId,
  onClose,
  onOpenLightbox,
}: {
  conversationId: string;
  onClose: () => void;
  onOpenLightbox: (items: LightboxItem[], index: number) => void;
}) {
  const [tab, setTab] = useState<Tab>('images');
  const [loadedConvId, setLoadedConvId] = useState<string | null>(null);
  const [images, setImages] = useState<AttachmentRecord[]>([]);
  const [audio, setAudio] = useState<AttachmentRecord[]>([]);
  const [music, setMusic] = useState<Array<{ id: string; music_meta: MusicMetadata; created_at: string }>>([]);

  const loading = loadedConvId !== conversationId;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/conversations/${conversationId}/media`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setImages(data.images ?? []);
        setAudio(data.audio ?? []);
        setMusic(data.music ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoadedConvId(conversationId);
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  const lightboxItems: LightboxItem[] = images
    .filter((img) => Boolean(img.signedUrl))
    .map((img) => ({
      id: img.id,
      src: img.signedUrl!,
      fileName: img.file_name,
      attachmentId: img.id,
    }));

  return (
    <aside className="retro-window flex flex-col h-full min-h-[380px] max-h-[calc(100dvh-140px)] bg-[#fbf8f1] animate-fade-in">
      <div className="retro-titlebar flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider">shared media</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close media gallery"
          className="retro-btn p-1"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 p-2 border-b border-[#d6cec0] bg-[#efe9dc] text-[11px]">
        <button
          type="button"
          onClick={() => setTab('images')}
          className={`retro-btn py-1.5 px-2 inline-flex items-center justify-center gap-1 ${
            tab === 'images' ? 'font-bold bg-[#fbf8f1] border-[#7a1212]' : ''
          }`}
        >
          <ImageIcon className="w-3 h-3" /> {images.length}
        </button>
        <button
          type="button"
          onClick={() => setTab('audio')}
          className={`retro-btn py-1.5 px-2 inline-flex items-center justify-center gap-1 ${
            tab === 'audio' ? 'font-bold bg-[#fbf8f1] border-[#7a1212]' : ''
          }`}
        >
          <Volume2 className="w-3 h-3" /> {audio.length}
        </button>
        <button
          type="button"
          onClick={() => setTab('music')}
          className={`retro-btn py-1.5 px-2 inline-flex items-center justify-center gap-1 ${
            tab === 'music' ? 'font-bold bg-[#fbf8f1] border-[#7a1212]' : ''
          }`}
        >
          <Music2 className="w-3 h-3" /> {music.length}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {loading ? (
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-square rounded bg-[#e6dfd1] animate-pulse" />
            ))}
          </div>
        ) : tab === 'images' ? (
          lightboxItems.length === 0 ? (
            <p className="text-xs club-muted text-center py-8">No photos shared yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {lightboxItems.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => onOpenLightbox(lightboxItems, idx)}
                  className="aspect-square rounded overflow-hidden border border-[#26201a] bg-[#e6dfd1] cursor-pointer hover:opacity-90 transition-opacity"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.src}
                    alt={img.fileName || 'Shared photo'}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )
        ) : tab === 'audio' ? (
          audio.length === 0 ? (
            <p className="text-xs club-muted text-center py-8">No audio clips shared yet.</p>
          ) : (
            audio.map((clip) => (
              <AudioPlayer
                key={clip.id}
                attachmentId={clip.id}
                src={clip.signedUrl}
                fileName={clip.file_name}
                initialDurationMs={clip.duration_ms}
              />
            ))
          )
        ) : music.length === 0 ? (
          <p className="text-xs club-muted text-center py-8">No music links shared yet.</p>
        ) : (
          music.map((item) => (
            <MusicCard key={item.id} metadata={item.music_meta} compact />
          ))
        )}
      </div>
    </aside>
  );
}
