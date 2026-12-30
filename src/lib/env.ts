const DEFAULT_MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const DEFAULT_MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB
const DEFAULT_MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_ATTACHMENTS_PER_MESSAGE = 6;

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getPublicSupabaseEnv(): { url: string | undefined; anonKey: string | undefined } {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function requirePublicSupabaseEnv(): { url: string; anonKey: string } {
  const { url, anonKey } = getPublicSupabaseEnv();
  if (!url || !anonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local'
    );
  }
  return { url, anonKey };
}

export const UPLOAD_LIMITS = {
  maxImageBytes: parsePositiveInt(process.env.NEXT_PUBLIC_MAX_IMAGE_BYTES, DEFAULT_MAX_IMAGE_BYTES),
  maxAudioBytes: parsePositiveInt(process.env.NEXT_PUBLIC_MAX_AUDIO_BYTES, DEFAULT_MAX_AUDIO_BYTES),
  maxAvatarBytes: parsePositiveInt(process.env.NEXT_PUBLIC_MAX_AVATAR_BYTES, DEFAULT_MAX_AVATAR_BYTES),
  maxAttachmentsPerMessage: parsePositiveInt(
    process.env.NEXT_PUBLIC_MAX_ATTACHMENTS_PER_MESSAGE,
    DEFAULT_MAX_ATTACHMENTS_PER_MESSAGE
  ),
} as const;

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }
  return '';
}
