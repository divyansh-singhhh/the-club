import type { MusicPlatform } from '@/lib/music/parser';

export interface MusicMetadata {
  platform: MusicPlatform;
  platformLabel: string;
  originalUrl: string;
  embedUrl: string | null;
  title: string;
  artist?: string | null;
  album?: string | null;
  artworkUrl?: string | null;
  entityType?: 'track' | 'album' | 'playlist' | 'episode' | 'video' | 'unknown';
}

export interface ClubMember {
  id: string;
  username: string;
  display_name: string;
  role: 'admin' | 'member';
  bio?: string | null;
  avatar_url?: string | null;
  avatar_path?: string | null;
  last_seen_at?: string | null;
  created_at?: string;
}

export interface ConversationMemberInfo {
  user_id: string;
  username: string;
  display_name: string;
  role: 'owner' | 'member';
  avatar_path: string | null;
  avatar_url: string | null;
  last_read_at: string;
  last_seen_at: string | null;
}

export interface ConversationSummary {
  id: string;
  type: 'dm' | 'group';
  title: string | null;
  avatar_path: string | null;
  last_message_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  created_at: string;
  is_pinned: boolean;
  is_muted: boolean;
  last_read_at: string;
  unread_count: number;
  members: ConversationMemberInfo[];
}

export interface AttachmentRecord {
  id: string;
  message_id: string;
  conversation_id: string;
  uploader_id: string;
  kind: 'image' | 'audio';
  bucket: 'chat-media' | 'chat-audio';
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  file_name: string;
  created_at: string;
  signedUrl?: string;
  thumbUrl?: string;
  localPreviewUrl?: string;
}

export interface ReactionRecord {
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface MessageSender {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  avatar_url: string | null;
}

export interface ReplyPreview {
  id: string;
  sender_id: string;
  sender_name: string;
  body: string | null;
  kind: MessageRecord['kind'];
  deleted_at: string | null;
}

export type DeliveryStatus = 'sending' | 'sent' | 'failed';

export interface MessageRecord {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  kind: 'text' | 'media' | 'music' | 'audio' | 'system';
  reply_to_id: string | null;
  music_meta: MusicMetadata | null;
  client_nonce: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  sender?: MessageSender;
  reply_preview?: ReplyPreview | null;
  attachments?: AttachmentRecord[];
  reactions?: ReactionRecord[];
  deliveryStatus?: DeliveryStatus;
  errorMessage?: string;
}

export interface TypingUser {
  userId: string;
  displayName: string;
  expiresAt: number;
}
