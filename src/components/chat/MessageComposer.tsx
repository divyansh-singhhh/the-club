'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Loader2,
  Music2,
  RotateCcw,
  Send,
  Smile,
  Volume2,
  X,
} from 'lucide-react';
import { UPLOAD_LIMITS } from '@/lib/env';
import { extractFirstUrl, parseMusicUrl } from '@/lib/music/parser';
import { uploadPrivateMedia, type UploadedMediaResult } from '@/lib/media/upload';
import { formatBytes, validateMediaForBucket } from '@/lib/media/validate';
import type { MessageRecord, MusicMetadata } from '@/lib/chat/types';
import MusicCard from './MusicCard';

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '👍', '✨', '😮', '😢', '🎵', '🙏', '👀', '💯', '🎉'];

export interface PendingUpload {
  id: string;
  file: File;
  kind: 'image' | 'audio';
  previewUrl: string | null;
  progress: number;
  status: 'uploading' | 'ready' | 'error';
  error?: string;
  uploaded?: UploadedMediaResult;
}

export default function MessageComposer({
  conversationId,
  replyTo,
  editingMessage,
  onCancelReply,
  onCancelEdit,
  onTyping,
  onStopTyping,
  onSendMessage,
  onSaveEdit,
}: {
  conversationId: string;
  replyTo: MessageRecord | null;
  editingMessage: MessageRecord | null;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onTyping: () => void;
  onStopTyping: () => void;
  onSendMessage: (payload: {
    body: string;
    attachments: UploadedMediaResult[];
    localPreviews: Array<{ storagePath: string; previewUrl: string }>;
    musicUrl?: string | null;
  }) => Promise<void>;
  onSaveEdit: (messageId: string, newBody: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [musicPreview, setMusicPreview] = useState<MusicMetadata | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const musicResolveUrlRef = useRef<string | null>(null);

  // Sync edit mode into input
  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.body || '');
      textareaRef.current?.focus();
    }
  }, [editingMessage]);

  // Clear pending uploads when changing conversation
  useEffect(() => {
    return () => {
      setUploads((prev) => {
        prev.forEach((u) => {
          if (u.previewUrl) URL.revokeObjectURL(u.previewUrl);
        });
        return [];
      });
    };
  }, [conversationId]);

  // Detect supported music links for live preview card before sending
  useEffect(() => {
    if (editingMessage) {
      setMusicPreview(null);
      return;
    }
    const url = extractFirstUrl(text);
    const parsed = url ? parseMusicUrl(url) : null;
    if (!parsed) {
      musicResolveUrlRef.current = null;
      setMusicPreview(null);
      return;
    }

    if (musicResolveUrlRef.current === parsed.originalUrl) return;
    musicResolveUrlRef.current = parsed.originalUrl;

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/music/resolve?url=${encodeURIComponent(parsed.originalUrl)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { metadata?: MusicMetadata };
        if (data.metadata && musicResolveUrlRef.current === parsed.originalUrl) {
          setMusicPreview(data.metadata);
        }
      } catch {
        // Fallback silently
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [text, editingMessage]);

  const startUpload = async (item: PendingUpload) => {
    const bucket = item.kind === 'image' ? 'chat-media' : 'chat-audio';
    setUploads((prev) =>
      prev.map((u) =>
        u.id === item.id ? { ...u, status: 'uploading', progress: 5, error: undefined } : u
      )
    );

    try {
      const uploaded = await uploadPrivateMedia({
        file: item.file,
        bucket,
        conversationId,
        onProgress: (pct) => {
          setUploads((prev) =>
            prev.map((u) => (u.id === item.id ? { ...u, progress: pct } : u))
          );
        },
      });
      setUploads((prev) =>
        prev.map((u) =>
          u.id === item.id ? { ...u, status: 'ready', progress: 100, uploaded } : u
        )
      );
    } catch (err) {
      setUploads((prev) =>
        prev.map((u) =>
          u.id === item.id
            ? {
                ...u,
                status: 'error',
                error: err instanceof Error ? err.message : 'Upload failed',
              }
            : u
        )
      );
    }
  };

  const enqueueFiles = (fileList: File[], forcedKind?: 'image' | 'audio') => {
    setError(null);
    const remaining = UPLOAD_LIMITS.maxAttachmentsPerMessage - uploads.length;
    if (remaining <= 0) {
      setError(`Max ${UPLOAD_LIMITS.maxAttachmentsPerMessage} attachments per message.`);
      return;
    }

    const accepted = fileList.slice(0, remaining);
    const newItems: PendingUpload[] = [];

    for (const file of accepted) {
      const isAudio = forcedKind === 'audio' || file.type.startsWith('audio/');
      const bucket = isAudio ? 'chat-audio' : 'chat-media';
      const check = validateMediaForBucket(bucket, file.type, file.size);
      if (!check.ok) {
        setError(check.error || 'Unsupported file.');
        continue;
      }

      const id = `up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      newItems.push({
        id,
        file,
        kind: isAudio ? 'audio' : 'image',
        previewUrl: isAudio ? null : URL.createObjectURL(file),
        progress: 0,
        status: 'uploading',
      });
    }

    if (newItems.length > 0) {
      setUploads((prev) => [...prev, ...newItems]);
      newItems.forEach((item) => {
        void startUpload(item);
      });
    }
  };

  const removeUpload = (id: string) => {
    setUploads((prev) => {
      const target = prev.find((u) => u.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((u) => u.id !== id);
    });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((i) => i.type.startsWith('image/'))
      .map((i) => i.getAsFile())
      .filter((f): f is File => Boolean(f));

    if (imageFiles.length > 0) {
      e.preventDefault();
      enqueueFiles(imageFiles, 'image');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) enqueueFiles(files);
  };

  const stillUploading = uploads.some((u) => u.status === 'uploading');
  const hasFailedUpload = uploads.some((u) => u.status === 'error');
  const readyUploads = uploads.filter((u) => u.status === 'ready' && u.uploaded);
  const canSend =
    !sending &&
    !stillUploading &&
    !hasFailedUpload &&
    (editingMessage ? Boolean(text.trim()) : Boolean(text.trim() || readyUploads.length > 0));

  const submit = async () => {
    if (!canSend) return;
    setError(null);
    setSending(true);
    onStopTyping();

    try {
      if (editingMessage) {
        await onSaveEdit(editingMessage.id, text.trim());
        setText('');
        onCancelEdit();
      } else {
        const body = text.trim();
        const attachments = readyUploads.map((u) => u.uploaded!);
        const localPreviews = readyUploads
          .filter((u) => u.previewUrl && u.uploaded)
          .map((u) => ({
            storagePath: u.uploaded!.storage_path,
            previewUrl: u.previewUrl!,
          }));

        setText('');
        setMusicPreview(null);
        musicResolveUrlRef.current = null;
        setUploads([]);

        await onSendMessage({
          body,
          attachments,
          localPreviews,
          musicUrl: musicPreview?.originalUrl ?? null,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send.');
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  return (
    <div
      className={`border-t border-[#26201a] bg-[#e6dfd1] p-2.5 sm:p-3 space-y-2 relative pb-[max(0.625rem,env(safe-area-inset-bottom))] ${
        dragging ? 'ring-2 ring-inset ring-[#7a1212] bg-[#f4e7e5]' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {dragging && (
        <div className="absolute inset-0 bg-[#fbf8f1]/90 border-2 border-dashed border-[#7a1212] flex items-center justify-center z-20 text-xs font-bold pointer-events-none">
          Drop images or audio files to attach
        </div>
      )}

      {/* Reply / Edit banner */}
      {(replyTo || editingMessage) && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[#26201a] bg-[#fbf8f1] text-xs animate-fade-in">
          <div className="min-w-0 truncate">
            <span className="font-bold mr-1.5">
              {editingMessage ? 'Editing message:' : `Replying to ${replyTo?.sender?.display_name || 'member'}:`}
            </span>
            <span className="club-muted">
              {(editingMessage?.body || replyTo?.body || 'attachment').slice(0, 80)}
            </span>
          </div>
          <button
            type="button"
            onClick={editingMessage ? onCancelEdit : onCancelReply}
            aria-label="Cancel"
            className="retro-btn p-0.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Detected music card preview */}
      {musicPreview && (
        <div className="relative animate-fade-in">
          <MusicCard metadata={musicPreview} compact />
          <button
            type="button"
            onClick={() => setMusicPreview(null)}
            aria-label="Dismiss music preview"
            className="retro-btn p-1 absolute top-1.5 right-1.5"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Pending attachment previews */}
      {uploads.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {uploads.map((u) => (
            <div
              key={u.id}
              className="relative border border-[#26201a] rounded bg-[#fbf8f1] p-1.5 flex items-center gap-2 max-w-[200px]"
            >
              {u.kind === 'image' && u.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={u.previewUrl}
                  alt={u.file.name}
                  className="w-12 h-12 rounded object-cover border border-[#26201a] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded border border-[#26201a] bg-[#efe9dc] flex items-center justify-center shrink-0">
                  <Volume2 className="w-5 h-5" />
                </div>
              )}

              <div className="min-w-0 flex-1 text-[10px] space-y-1">
                <p className="font-bold truncate">{u.file.name}</p>
                <p className="club-muted">{formatBytes(u.file.size)}</p>
                {u.status === 'uploading' && (
                  <div className="w-full h-1.5 bg-[#d6cec0] rounded overflow-hidden">
                    <div
                      className="h-full bg-[#7a1212] transition-all duration-150"
                      style={{ width: `${u.progress}%` }}
                    />
                  </div>
                )}
                {u.status === 'error' && (
                  <button
                    type="button"
                    onClick={() => void startUpload(u)}
                    className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> retry
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeUpload(u.id)}
                aria-label="Remove attachment"
                className="retro-btn p-0.5 absolute -top-2 -right-2"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-[11px] font-bold border border-[#9a4a46] bg-[#f4dedc] px-2.5 py-1 rounded">
          {error}
        </p>
      )}

      <div className="flex items-end gap-1.5 sm:gap-2">
        <input
          ref={imageInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length) enqueueFiles(files, 'image');
            e.target.value = '';
          }}
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,audio/x-m4a"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length) enqueueFiles(files, 'audio');
            e.target.value = '';
          }}
        />

        {!editingMessage && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              title="Attach image (or drag & drop / paste)"
              aria-label="Attach image"
              className="retro-btn p-2"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              title="Attach audio file"
              aria-label="Attach audio"
              className="retro-btn p-2"
            >
              <Music2 className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="relative flex-1 min-w-0">
          {emojiOpen && (
            <div className="absolute bottom-full mb-2 left-0 retro-window bg-[#fbf8f1] p-2 flex flex-wrap gap-1 z-30 w-56 animate-fade-in">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    setText((t) => `${t}${em}`);
                    setEmojiOpen(false);
                    textareaRef.current?.focus();
                  }}
                  className="w-8 h-8 rounded hover:bg-[#e6dfd1] text-base flex items-center justify-center cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-end border border-[#26201a] rounded bg-[#fbf8f1] focus-within:border-[#7a1212]">
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              aria-label="Insert emoji"
              className="p-2 shrink-0 cursor-pointer hover:opacity-80"
            >
              <Smile className="w-4 h-4" />
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onPaste={handlePaste}
              onChange={(e) => {
                setText(e.target.value);
                if (!editingMessage && e.target.value.trim()) {
                  onTyping();
                } else {
                  onStopTyping();
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submit();
                } else if (e.key === 'Escape') {
                  if (editingMessage) onCancelEdit();
                  else if (replyTo) onCancelReply();
                  setEmojiOpen(false);
                }
              }}
              onBlur={onStopTyping}
              maxLength={4000}
              placeholder={
                editingMessage
                  ? 'Edit message...'
                  : 'Message... paste image or drop a Spotify / YT Music / Apple Music / SoundCloud link'
              }
              className="flex-1 min-w-0 bg-transparent py-2 pr-2.5 text-sm resize-none max-h-32 leading-snug border-0 focus:ring-0 focus:shadow-none"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!canSend}
          onClick={() => void submit()}
          aria-label="Send message"
          className="retro-btn px-3.5 py-2 font-bold text-xs inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
        >
          {sending || stillUploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">{editingMessage ? 'save' : 'send'}</span>
        </button>
      </div>
    </div>
  );
}
