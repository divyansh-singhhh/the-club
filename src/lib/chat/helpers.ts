import type { MessageRecord, ReactionRecord } from './types';

export function sortMessagesChronologically(messages: MessageRecord[]): MessageRecord[] {
  return [...messages].sort((a, b) => {
    const tDiff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (tDiff !== 0) return tDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Merges incoming messages (optimistic, paginated, or realtime) into an existing list
 * without duplicates, reconciling optimistic messages by client_nonce when confirmed by server.
 */
export function mergeMessages(
  existing: MessageRecord[],
  incoming: MessageRecord[]
): MessageRecord[] {
  const byId = new Map<string, MessageRecord>();
  const nonceToId = new Map<string, string>();

  const upsert = (msg: MessageRecord) => {
    // If an optimistic placeholder with the same client_nonce exists, replace it
    if (msg.client_nonce && nonceToId.has(msg.client_nonce)) {
      const prevId = nonceToId.get(msg.client_nonce)!;
      if (prevId !== msg.id) {
        const prev = byId.get(prevId);
        // Prefer authoritative server message over local optimistic item
        if (prev?.deliveryStatus === 'sending' || prev?.deliveryStatus === 'failed') {
          byId.delete(prevId);
        } else if (msg.deliveryStatus === 'sending' || msg.deliveryStatus === 'failed') {
          return;
        }
      }
    }

    const current = byId.get(msg.id);
    if (current) {
      byId.set(msg.id, {
        ...current,
        ...msg,
        sender: msg.sender ?? current.sender,
        reply_preview: msg.reply_preview !== undefined ? msg.reply_preview : current.reply_preview,
        attachments: msg.attachments && msg.attachments.length > 0 ? msg.attachments : current.attachments,
        reactions: msg.reactions !== undefined ? msg.reactions : current.reactions,
        deliveryStatus: msg.deliveryStatus ?? 'sent',
      });
    } else {
      byId.set(msg.id, {
        ...msg,
        deliveryStatus: msg.deliveryStatus ?? 'sent',
      });
    }

    if (msg.client_nonce) {
      nonceToId.set(msg.client_nonce, msg.id);
    }
  };

  for (const msg of existing) upsert(msg);
  for (const msg of incoming) upsert(msg);

  return sortMessagesChronologically(Array.from(byId.values()));
}

export function isSameDay(isoA: string, isoB: string): boolean {
  const a = new Date(isoA);
  const b = new Date(isoB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function shouldGroupWithPrevious(
  prev: MessageRecord | undefined,
  current: MessageRecord,
  windowMs = 5 * 60 * 1000
): boolean {
  if (!prev) return false;
  if (prev.kind === 'system' || current.kind === 'system') return false;
  if (prev.sender_id !== current.sender_id) return false;
  if (current.reply_to_id) return false;
  if (!isSameDay(prev.created_at, current.created_at)) return false;
  const gap = new Date(current.created_at).getTime() - new Date(prev.created_at).getTime();
  return gap >= 0 && gap <= windowMs;
}

export function getDateSeparatorLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const startOfNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfNow - startOfDate) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function computeFirstUnreadMessageId(
  messages: MessageRecord[],
  currentUserId: string,
  lastReadAtIso: string | null | undefined
): string | null {
  if (!lastReadAtIso) return null;
  const cutoff = new Date(lastReadAtIso).getTime();
  if (!Number.isFinite(cutoff) || cutoff <= 0) return null;
  for (const msg of messages) {
    if (msg.sender_id === currentUserId) continue;
    if (msg.deleted_at) continue;
    if (new Date(msg.created_at).getTime() > cutoff) {
      return msg.id;
    }
  }
  return null;
}

export function aggregateReactions(
  reactions: ReactionRecord[] | undefined,
  currentUserId: string
): Array<{ emoji: string; count: number; reactedByMe: boolean; userIds: string[] }> {
  if (!reactions?.length) return [];
  const map = new Map<string, { emoji: string; count: number; reactedByMe: boolean; userIds: string[] }>();
  for (const r of reactions) {
    const entry = map.get(r.emoji) ?? {
      emoji: r.emoji,
      count: 0,
      reactedByMe: false,
      userIds: [],
    };
    entry.count += 1;
    entry.userIds.push(r.user_id);
    if (r.user_id === currentUserId) entry.reactedByMe = true;
    map.set(r.emoji, entry);
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.emoji.localeCompare(b.emoji));
}

export function formatMessageTime(iso?: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatShortTimestamp(iso?: string | null, now = new Date()): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (isSameDay(iso, now.toISOString())) {
    return formatMessageTime(iso);
  }
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatRelativeLastSeen(iso?: string | null, now = new Date()): string {
  if (!iso) return 'Offline';
  const diffSec = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Active just now';
  if (diffSec < 3600) return `Last seen ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `Last seen ${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days === 1) return 'Last seen yesterday';
  if (days < 7) return `Last seen ${days}d ago`;
  return `Last seen ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

export function formatDurationMs(ms?: number | null): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatTypingLabel(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} is typing...`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing...`;
  return `${names[0]} and ${names.length - 1} others are typing...`;
}

export function createClientNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `nonce-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
