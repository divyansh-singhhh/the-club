'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Loader2 } from 'lucide-react';
import { uploadPrivateMedia } from '@/lib/media/upload';
import { updateAvatarPathAction } from '@/app/actions';
import { useSignedUrls } from '@/hooks/useSignedUrls';
import Avatar from './Avatar';

export default function AvatarUploader({
  displayName,
  avatarPath,
  avatarUrl,
}: {
  displayName: string;
  avatarPath?: string | null;
  avatarUrl?: string | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const { avatarMap } = useSignedUrls({
    avatarPaths: avatarPath ? [avatarPath] : [],
  });

  const shownSrc = localPreview || (avatarPath ? avatarMap[avatarPath] : avatarUrl) || null;

  const handleFile = async (file: File) => {
    setError(null);
    setStatus(null);
    setUploading(true);
    const preview = URL.createObjectURL(file);
    setLocalPreview(preview);

    try {
      const uploaded = await uploadPrivateMedia({ file, bucket: 'avatars' });
      const res = await updateAvatarPathAction(uploaded.storage_path);
      if (!res.ok) throw new Error(res.error || 'Could not update avatar.');
      setStatus('Avatar updated.');
      router.refresh();
    } catch (err) {
      setLocalPreview(null);
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar name={displayName} src={shownSrc} size="xl" />
      <div className="space-y-1.5 text-xs">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="retro-btn px-3 py-1.5 font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          {uploading ? 'uploading…' : 'change picture'}
        </button>
        <p className="text-[11px] club-muted">JPEG, PNG, or WebP · max 5 MB · private storage</p>
        {error && <p className="text-[11px] font-bold">{error}</p>}
        {status && <p className="text-[11px] font-bold">{status}</p>}
      </div>
    </div>
  );
}
