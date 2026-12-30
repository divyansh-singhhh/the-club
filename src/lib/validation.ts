import { z } from 'zod';
import { UPLOAD_LIMITS } from './env.ts';

export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const safeHttpsUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .max(2048, 'URL is too long')
  .refine(isSafeHttpsUrl, 'Only valid https:// URLs are allowed');

export const uuidSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Invalid ID');

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(200),
});

export const inviteSignupSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, 'Invite code is required')
    .max(64, 'Invite code is too long')
    .regex(/^[a-zA-Z0-9-]+$/, 'Invalid invite code format'),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(200, 'Password is too long'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9_]{3,24}$/,
      'Username must be 3-24 characters using lowercase letters, numbers, or underscores'
    ),
  display_name: z.string().trim().max(40, 'Display name max 40 characters').optional(),
});

export const memberStatusSchema = z.enum(['approved', 'rejected', 'banned', 'pending']);

export const shoutSchema = z.object({
  message: z.string().trim().min(1, 'Say something first').max(280, 'Max 280 characters'),
});

export const postSchema = z.object({
  content: z.string().trim().min(1, 'Write something first').max(1000, 'Max 1000 characters'),
});

export const planSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140, 'Max 140 characters'),
  event_date: z.string().trim().max(80, 'Max 80 characters').optional().default(''),
  details: z.string().trim().max(1000, 'Max 1000 characters').optional().default(''),
});

export const mediaItemSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160, 'Max 160 characters'),
  category: z.enum(['music', 'book', 'film/tv', 'game']).default('music'),
  note: z.string().trim().max(500, 'Max 500 characters').optional().default(''),
  music_url: z.string().trim().max(2048).optional().default(''),
});

export const guestbookSchema = z.object({
  message: z.string().trim().min(1, 'Leave a note first').max(500, 'Max 500 characters'),
});

export const galleryUrlSchema = z.object({
  image_url: safeHttpsUrlSchema,
  caption: z.string().trim().max(240, 'Max 240 characters').optional().default(''),
});

export const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(1, 'Display name is required').max(40, 'Max 40 characters'),
  bio: z.string().trim().max(300, 'Bio max 300 characters').optional().default(''),
});

export const createConversationSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('dm'),
    other_user_id: uuidSchema,
  }),
  z.object({
    type: z.literal('group'),
    title: z.string().trim().min(1, 'Group name is required').max(80, 'Max 80 characters'),
    member_ids: z.array(uuidSchema).min(1, 'Pick at least one member').max(14, 'Max 15 members total'),
  }),
]);

export const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  is_pinned: z.boolean().optional(),
  is_muted: z.boolean().optional(),
});

export const attachmentInputSchema = z.object({
  kind: z.enum(['image', 'audio']),
  bucket: z.enum(['chat-media', 'chat-audio']),
  storage_path: z.string().trim().min(10).max(300),
  mime_type: z.string().trim().min(3).max(100),
  size_bytes: z.number().int().positive().max(UPLOAD_LIMITS.maxAudioBytes),
  width: z.number().int().positive().max(16000).nullable().optional(),
  height: z.number().int().positive().max(16000).nullable().optional(),
  duration_ms: z.number().int().nonnegative().max(60 * 60 * 1000).nullable().optional(),
  file_name: z.string().trim().min(1).max(180),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().max(4000, 'Message max 4000 characters').nullable().optional(),
  reply_to_id: uuidSchema.nullable().optional(),
  client_nonce: z.string().trim().min(8).max(80).optional(),
  music_url: z.string().trim().max(2048).nullable().optional(),
  attachments: z.array(attachmentInputSchema).max(UPLOAD_LIMITS.maxAttachmentsPerMessage).optional(),
});

export const editMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(4000, 'Max 4000 characters'),
});

export const reactionSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});

export const uploadUrlRequestSchema = z.object({
  bucket: z.enum(['chat-media', 'chat-audio', 'avatars', 'gallery-media']),
  conversation_id: uuidSchema.optional(),
  mime_type: z.string().trim().min(3).max(100),
  size_bytes: z.number().int().positive(),
  file_name: z.string().trim().min(1).max(180),
});

export const signedReadRequestSchema = z.object({
  attachment_ids: z.array(uuidSchema).max(60).optional(),
  avatar_paths: z.array(z.string().trim().min(5).max(300)).max(30).optional(),
  gallery_ids: z.array(uuidSchema).max(60).optional(),
  download: z.boolean().optional(),
});
