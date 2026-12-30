import { UPLOAD_LIMITS } from '../env.ts';

export const ALLOWED_IMAGE_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const;

export const ALLOWED_AVATAR_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export const ALLOWED_AUDIO_MIME_TYPES = {
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
} as const;

export type MediaBucket = 'chat-media' | 'chat-audio' | 'avatars' | 'gallery-media';

export interface MediaValidationResult {
  ok: boolean;
  error?: string;
  extension?: string;
  kind?: 'image' | 'audio';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/[/\\]/g, '').trim() || 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);
  return cleaned || 'file';
}

export function validateMediaForBucket(
  bucket: MediaBucket,
  mimeType: string,
  sizeBytes: number
): MediaValidationResult {
  const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'File appears to be empty.' };
  }

  if (bucket === 'chat-audio') {
    const ext = ALLOWED_AUDIO_MIME_TYPES[normalizedMime as keyof typeof ALLOWED_AUDIO_MIME_TYPES];
    if (!ext) {
      return {
        ok: false,
        error: 'Unsupported audio type. Use MP3, M4A, WAV, OGG, or WebM.',
      };
    }
    if (sizeBytes > UPLOAD_LIMITS.maxAudioBytes) {
      return {
        ok: false,
        error: `Audio exceeds ${formatBytes(UPLOAD_LIMITS.maxAudioBytes)} limit.`,
      };
    }
    return { ok: true, extension: ext, kind: 'audio' };
  }

  if (bucket === 'avatars') {
    const ext = ALLOWED_AVATAR_MIME_TYPES[normalizedMime as keyof typeof ALLOWED_AVATAR_MIME_TYPES];
    if (!ext) {
      return {
        ok: false,
        error: 'Unsupported avatar format. Use JPEG, PNG, or WebP.',
      };
    }
    if (sizeBytes > UPLOAD_LIMITS.maxAvatarBytes) {
      return {
        ok: false,
        error: `Avatar exceeds ${formatBytes(UPLOAD_LIMITS.maxAvatarBytes)} limit.`,
      };
    }
    return { ok: true, extension: ext, kind: 'image' };
  }

  const ext = ALLOWED_IMAGE_MIME_TYPES[normalizedMime as keyof typeof ALLOWED_IMAGE_MIME_TYPES];
  if (!ext) {
    return {
      ok: false,
      error: 'Unsupported image format. Use JPEG, PNG, WebP, or GIF.',
    };
  }
  if (sizeBytes > UPLOAD_LIMITS.maxImageBytes) {
    return {
      ok: false,
      error: `Image exceeds ${formatBytes(UPLOAD_LIMITS.maxImageBytes)} limit.`,
    };
  }
  return { ok: true, extension: ext, kind: 'image' };
}

/**
 * Strips EXIF/metadata from static JPEG/PNG/WebP images on the client via Canvas re-encoding,
 * and measures natural pixel dimensions. Leaves animated GIFs untouched.
 */
export async function stripImageExifAndMeasure(
  file: File,
  maxDimension = 2048
): Promise<{ blob: Blob; mimeType: string; width: number; height: number }> {
  const mime = file.type.toLowerCase();

  if (mime === 'image/gif' || typeof document === 'undefined') {
    const dims = await measureImageFile(file);
    return { blob: file, mimeType: mime || 'image/gif', ...dims };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    let { width, height } = { width: img.naturalWidth, height: img.naturalHeight };
    if (width <= 0 || height <= 0) {
      throw new Error('Image has invalid dimensions.');
    }

    if (width > maxDimension || height > maxDimension) {
      const scale = Math.min(maxDimension / width, maxDimension / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, mimeType: mime, width: img.naturalWidth, height: img.naturalHeight };
    }

    ctx.drawImage(img, 0, 0, width, height);

    const outMime = mime === 'image/png' ? 'image/png' : mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const quality = outMime === 'image/png' ? undefined : 0.88;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outMime, quality)
    );

    if (!blob) {
      return { blob: file, mimeType: mime, width: img.naturalWidth, height: img.naturalHeight };
    }

    return { blob, mimeType: outMime, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function measureImageFile(file: File): Promise<{ width: number; height: number }> {
  if (typeof document === 'undefined') return { width: 0, height: 0 };
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image dimensions.'));
      el.src = objectUrl;
    });
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function measureAudioDurationMs(file: File): Promise<number | null> {
  if (typeof document === 'undefined') return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<number | null>((resolve) => {
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      const cleanup = () => {
        audio.src = '';
      };
      audio.onloadedmetadata = () => {
        const ms = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : null;
        cleanup();
        resolve(ms);
      };
      audio.onerror = () => {
        cleanup();
        resolve(null);
      };
      audio.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generates a unique, safe object name inside a Supabase Storage bucket.
 * Server-side only or isomorphic using crypto.randomUUID().
 */
export function buildStoragePath(
  prefixSegments: string[],
  extension: string
): string {
  const safeSegments = prefixSegments.map((s) => s.replace(/[^a-zA-Z0-9-]/g, ''));
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${safeSegments.join('/')}/${id}.${safeExt}`;
}
