'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import { addGalleryItem, addUploadedGalleryItemAction, deleteGalleryItem } from '@/app/actions';
import { uploadPrivateMedia } from '@/lib/media/upload';
import { useSignedUrls } from '@/hooks/useSignedUrls';
import ImageLightbox, { type LightboxItem } from '@/components/chat/ImageLightbox';

export interface GalleryItemRow {
  id: string;
  author_id: string;
  image_url: string | null;
  storage_path: string | null;
  caption: string | null;
  created_at: string;
  author_name: string;
}

export default function GalleryClient({
  items,
  currentUserId,
  isAdmin,
  initialError,
}: {
  items: GalleryItemRow[];
  currentUserId: string;
  isAdmin: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(initialError || null);
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [dragging, setDragging] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const storageIds = useMemo(
    () => items.filter((i) => i.storage_path).map((i) => i.id),
    [items]
  );

  const { galleryMap } = useSignedUrls({ galleryIds: storageIds });

  const resolvedItems = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        src: item.storage_path ? galleryMap[item.id] : item.image_url,
      })),
    [items, galleryMap]
  );

  const lightboxItems: LightboxItem[] = useMemo(
    () =>
      resolvedItems
        .filter((r) => Boolean(r.src))
        .map((r) => ({
          id: r.id,
          src: r.src!,
          caption: r.caption || undefined,
          authorName: r.author_name,
        })),
    [resolvedItems]
  );

  const handleFileUpload = async (file: File) => {
    setError(null);
    setUploading(true);
    setProgress(5);
    try {
      const uploaded = await uploadPrivateMedia({
        file,
        bucket: 'gallery-media',
        onProgress: setProgress,
      });

      const res = await addUploadedGalleryItemAction({
        storage_path: uploaded.storage_path,
        caption,
        mime_type: uploaded.mime_type,
        size_bytes: uploaded.size_bytes,
        width: uploaded.width,
        height: uploaded.height,
      });
      if (!res.ok) {
        throw new Error(res.error || 'Could not save photo.');
      }
      setCaption('');
      setProgress(0);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="retro-window">
        <div className="retro-titlebar flex items-center justify-between gap-2">
          <span>add photo</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`retro-btn text-[10px] px-2 py-0.5 inline-flex items-center gap-1 ${
                mode === 'upload' ? 'bg-[#fbf8f1] font-bold border-[#7a1212]' : ''
              }`}
            >
              <ImagePlus className="w-3 h-3" /> upload
            </button>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`retro-btn text-[10px] px-2 py-0.5 inline-flex items-center gap-1 ${
                mode === 'url' ? 'bg-[#fbf8f1] font-bold border-[#7a1212]' : ''
              }`}
            >
              <Link2 className="w-3 h-3" /> https link
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-3 border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 text-xs">
            {error}
          </div>
        )}

        {mode === 'upload' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer?.files?.[0];
              if (file) void handleFileUpload(file);
            }}
            className={`p-4 space-y-3 text-xs ${dragging ? 'bg-[#f4e7e5]' : ''}`}
          >
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={240}
              placeholder="caption (optional)"
              className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <div className="border-2 border-dashed border-[#8a7f70] rounded bg-[#efe9dc] p-5 text-center space-y-2">
              <p className="club-muted">
                Drag & drop a photo here (stored privately, EXIF metadata stripped for JPEG/PNG/WebP).
              </p>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="retro-btn font-bold px-4 py-1.5 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> uploading {progress}%
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-3.5 h-3.5" /> choose photo
                  </>
                )}
              </button>
              {uploading && (
                <div className="max-w-xs mx-auto h-1.5 bg-[#d6cec0] rounded overflow-hidden">
                  <div
                    className="h-full bg-[#7a1212] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <form action={addGalleryItem} className="p-4 space-y-2.5 text-xs">
            <input
              name="image_url"
              type="url"
              required
              placeholder="https://..."
              className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2"
            />
            <input
              name="caption"
              type="text"
              maxLength={240}
              placeholder="caption (optional)"
              className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2"
            />
            <button type="submit" className="retro-btn font-bold px-4 py-1.5">
              post photo link
            </button>
          </form>
        )}
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">club photos ({items.length})</div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          {resolvedItems.length === 0 ? (
            <p className="club-muted sm:col-span-2 md:col-span-3 text-center py-8">
              No photos yet — upload a private memory above to start the wall.
            </p>
          ) : (
            resolvedItems.map((item) => {
              const lbIndex = lightboxItems.findIndex((l) => l.id === item.id);
              const canDelete = item.author_id === currentUserId || isAdmin;
              return (
                <div
                  key={item.id}
                  className="group border border-[#26201a] rounded bg-[#fbf8f1] p-2 space-y-1.5 relative"
                >
                  {item.src ? (
                    <button
                      type="button"
                      onClick={() => lbIndex >= 0 && setLightboxIdx(lbIndex)}
                      className="w-full block overflow-hidden rounded border border-[#26201a] cursor-pointer hover:opacity-95 transition-opacity"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.src}
                        alt={item.caption || 'gallery'}
                        loading="lazy"
                        className="w-full h-44 object-cover"
                      />
                    </button>
                  ) : (
                    <div className="w-full h-44 rounded border border-[#26201a] bg-[#e6dfd1] animate-pulse flex items-center justify-center club-muted">
                      loading…
                    </div>
                  )}
                  {item.caption && <p className="leading-snug">{item.caption}</p>}
                  <div className="flex items-center justify-between gap-2 text-[11px] club-muted">
                    <span>by {item.author_name}</span>
                    {canDelete && (
                      <form action={deleteGalleryItem}>
                        <input type="hidden" name="id" value={item.id} />
                        <button
                          type="submit"
                          aria-label="Delete photo"
                          className="p-1 rounded hover:bg-[#f4dedc] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {lightboxIdx !== null && lightboxItems.length > 0 && (
        <ImageLightbox
          items={lightboxItems}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </div>
  );
}
