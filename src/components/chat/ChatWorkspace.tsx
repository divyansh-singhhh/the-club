'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import type {
  ClubMember,
  ConversationSummary,
  MessageRecord,
} from '@/lib/chat/types';
import { createClientNonce, mergeMessages } from '@/lib/chat/helpers';
import type { UploadedMediaResult } from '@/lib/media/upload';
import { useClubPresence } from '@/components/PresenceProvider';
import { useSignedUrls } from '@/hooks/useSignedUrls';
import { useConversationRealtime } from '@/hooks/useConversationRealtime';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
import ConversationList from './ConversationList';
import MessageThread from './MessageThread';
import MessageComposer from './MessageComposer';
import MediaGalleryDrawer from './MediaGalleryDrawer';
import ImageLightbox, { type LightboxItem } from './ImageLightbox';

export default function ChatWorkspace({
  currentUserId,
  currentDisplayName,
  currentUsername,
  initialConversationId = null,
}: {
  currentUserId: string;
  currentDisplayName: string;
  currentUsername: string;
  initialConversationId?: string | null;
}) {
  const router = useRouter();
  const { onlineUserIds, lastSeenMap, setTotalUnread } = useClubPresence();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [initialLastReadAt, setInitialLastReadAt] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<MessageRecord | null>(null);
  const [editingMsg, setEditingMsg] = useState<MessageRecord | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ items: LightboxItem[]; index: number } | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;

  const avatarPaths = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => m.avatar_path && set.add(m.avatar_path));
    conversations.forEach((c) =>
      c.members.forEach((m) => m.avatar_path && set.add(m.avatar_path))
    );
    return Array.from(set);
  }, [members, conversations]);

  const { avatarMap } = useSignedUrls({ avatarPaths });

  const loadConversations = useCallback(async () => {
    try {
      const [convRes, memRes] = await Promise.all([
        fetch('/api/conversations'),
        fetch('/api/members'),
      ]);
      if (convRes.ok) {
        const data = (await convRes.json()) as { conversations?: ConversationSummary[] };
        const list = data.conversations ?? [];
        setConversations(list);
        const unreadSum = list.reduce((acc, c) => acc + Number(c.unread_count ?? 0), 0);
        setTotalUnread(unreadSum);
      } else {
        const err = (await convRes.json().catch(() => ({}))) as { error?: string };
        setBannerError(err.error || 'Could not load conversations. Ensure SQL migrations 002-004 are applied.');
      }
      if (memRes.ok) {
        const data = (await memRes.json()) as { members?: ClubMember[] };
        setMembers(data.members ?? []);
      }
    } finally {
      setLoadingConvs(false);
    }
  }, [setTotalUnread]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const markRead = useCallback(
    async (convId: string, latestMessageId?: string) => {
      try {
        await fetch(`/api/conversations/${convId}/read`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message_id: latestMessageId }),
        });
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === convId ? { ...c, unread_count: 0, last_read_at: new Date().toISOString() } : c
          );
          setTotalUnread(updated.reduce((acc, c) => acc + Number(c.unread_count ?? 0), 0));
          return updated;
        });
      } catch {
        // Non-fatal
      }
    },
    [setTotalUnread]
  );

  const loadMessages = useCallback(
    async (convId: string) => {
      setLoadingMsgs(true);
      setMessages([]);
      setHasMore(false);
      setNextCursor(null);
      setReplyTo(null);
      setEditingMsg(null);
      try {
        const res = await fetch(`/api/conversations/${convId}/messages`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          messages?: MessageRecord[];
          hasMore?: boolean;
          nextCursor?: string | null;
        };
        if (activeIdRef.current !== convId) return;
        const loaded = data.messages ?? [];
        setMessages(loaded);
        setHasMore(Boolean(data.hasMore));
        setNextCursor(data.nextCursor ?? null);

        const lastMsg = loaded[loaded.length - 1];
        if (lastMsg) {
          void markRead(convId, lastMsg.id);
        }
      } finally {
        if (activeIdRef.current === convId) setLoadingMsgs(false);
      }
    },
    [markRead]
  );

  // Sync unread boundary snapshot right when switching conversations
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    const conv = conversations.find((c) => c.id === activeId);
    setInitialLastReadAt(conv?.last_read_at ?? null);
    void loadMessages(activeId);
    // Intentionally omit `conversations` so read updates don't reload the thread
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, loadMessages]);

  const fetchLatestMissed = useCallback(async () => {
    const convId = activeIdRef.current;
    if (!convId) return;
    const latest = messages[messages.length - 1];
    const query = latest
      ? `?after=${encodeURIComponent(latest.created_at)}`
      : '';
    const res = await fetch(`/api/conversations/${convId}/messages${query}`);
    if (!res.ok) return;
    const data = (await res.json()) as { messages?: MessageRecord[] };
    if (data.messages && data.messages.length > 0 && activeIdRef.current === convId) {
      setMessages((prev) => mergeMessages(prev, data.messages!));
      void markRead(convId, data.messages[data.messages.length - 1].id);
    }
    void loadConversations();
  }, [messages, markRead, loadConversations]);

  // Real-time Postgres Changes for active conversation
  const { connectionState } = useConversationRealtime({
    conversationId: activeId,
    onMessageChange: ({ eventType, row }) => {
      if (eventType === 'INSERT') {
        // Fetch hydrated message (sender, reply preview, signed attachments)
        void fetch(
          `/api/conversations/${row.conversation_id}/messages?limit=5`
        )
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { messages?: MessageRecord[] } | null) => {
            if (!data?.messages || activeIdRef.current !== row.conversation_id) return;
            setMessages((prev) => mergeMessages(prev, data.messages!));
            if (row.sender_id !== currentUserId) {
              void markRead(row.conversation_id, row.id);
            }
          });
        void loadConversations();
      } else if (eventType === 'UPDATE') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === row.id
              ? {
                  ...m,
                  body: row.body !== undefined ? row.body : m.body,
                  edited_at: row.edited_at !== undefined ? row.edited_at : m.edited_at,
                  deleted_at: row.deleted_at !== undefined ? row.deleted_at : m.deleted_at,
                  music_meta: row.deleted_at ? null : m.music_meta,
                  attachments: row.deleted_at ? [] : m.attachments,
                }
              : m
          )
        );
        void loadConversations();
      }
    },
    onReactionChange: ({ eventType, row }) => {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== row.message_id) return m;
          const existing = m.reactions ?? [];
          if (eventType === 'INSERT') {
            if (
              existing.some(
                (r) => r.user_id === row.user_id && r.emoji === row.emoji
              )
            ) {
              return m;
            }
            return { ...m, reactions: [...existing, row] };
          }
          return {
            ...m,
            reactions: existing.filter(
              (r) => !(r.user_id === row.user_id && r.emoji === row.emoji)
            ),
          };
        })
      );
    },
    onMemberReadChange: ({ userId, lastReadAt, lastReadMessageId }) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeIdRef.current) return c;
          return {
            ...c,
            members: c.members.map((m) =>
              m.user_id === userId
                ? { ...m, last_read_at: lastReadAt || m.last_read_at }
                : m
            ),
          };
        })
      );
      void lastReadMessageId;
    },
    onReconnect: () => {
      void fetchLatestMissed();
    },
  });

  // Live typing indicator (Broadcast, zero DB writes)
  const { typingUsers, notifyTyping, stopTyping } = useTypingIndicator(
    activeId,
    currentUserId,
    currentDisplayName
  );

  const handleSelectConversation = (id: string) => {
    setActiveId(id);
    setMediaOpen(false);
    router.replace(`/messages/${id}`, { scroll: false });
  };

  const handleStartDm = async (memberId: string) => {
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'dm', other_user_id: memberId }),
    });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) throw new Error(data.error || 'Could not start DM.');
    await loadConversations();
    handleSelectConversation(data.id);
  };

  const handleCreateGroup = async (title: string, memberIds: string[]) => {
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'group', title, member_ids: memberIds }),
    });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) throw new Error(data.error || 'Could not create group.');
    await loadConversations();
    handleSelectConversation(data.id);
  };

  const handleLoadOlder = async () => {
    if (!activeId || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/conversations/${activeId}/messages?before=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages?: MessageRecord[];
        hasMore?: boolean;
        nextCursor?: string | null;
      };
      if (activeIdRef.current !== activeId) return;
      setMessages((prev) => mergeMessages(data.messages ?? [], prev));
      setHasMore(Boolean(data.hasMore));
      setNextCursor(data.nextCursor ?? null);
    } finally {
      setLoadingOlder(false);
    }
  };

  const postMessageToServer = async (
    convId: string,
    nonce: string,
    tempId: string,
    body: string,
    replyTargetId: string | null,
    attachments: UploadedMediaResult[],
    musicUrl?: string | null
  ) => {
    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: body || null,
          reply_to_id: replyTargetId,
          client_nonce: nonce,
          music_url: musicUrl ?? null,
          attachments: attachments.map((a) => ({
            kind: a.kind,
            bucket: a.bucket,
            storage_path: a.storage_path,
            mime_type: a.mime_type,
            size_bytes: a.size_bytes,
            width: a.width,
            height: a.height,
            duration_ms: a.duration_ms,
            file_name: a.file_name,
          })),
        }),
      });
      const data = (await res.json()) as { message?: MessageRecord; error?: string };
      if (!res.ok || !data.message) {
        throw new Error(data.error || 'Failed to send message');
      }
      setMessages((prev) => mergeMessages(prev, [data.message!]));
      void loadConversations();
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                deliveryStatus: 'failed',
                errorMessage: err instanceof Error ? err.message : 'Send failed',
              }
            : m
        )
      );
    }
  };

  const handleSendMessage = async ({
    body,
    attachments,
    localPreviews,
    musicUrl,
  }: {
    body: string;
    attachments: UploadedMediaResult[];
    localPreviews: Array<{ storagePath: string; previewUrl: string }>;
    musicUrl?: string | null;
  }) => {
    if (!activeId) return;
    const nonce = createClientNonce();
    const tempId = `temp-${nonce}`;
    const replyTarget = replyTo;
    setReplyTo(null);

    const previewMap = new Map(localPreviews.map((p) => [p.storagePath, p.previewUrl]));
    const optimistic: MessageRecord = {
      id: tempId,
      conversation_id: activeId,
      sender_id: currentUserId,
      body: body || null,
      kind: attachments.some((a) => a.kind === 'image')
        ? 'media'
        : attachments.some((a) => a.kind === 'audio')
        ? 'audio'
        : musicUrl
        ? 'music'
        : 'text',
      reply_to_id: replyTarget?.id ?? null,
      music_meta: null,
      client_nonce: nonce,
      edited_at: null,
      deleted_at: null,
      created_at: new Date().toISOString(),
      sender: {
        id: currentUserId,
        username: currentUsername,
        display_name: currentDisplayName,
        avatar_path: null,
        avatar_url: null,
      },
      reply_preview: replyTarget
        ? {
            id: replyTarget.id,
            sender_id: replyTarget.sender_id,
            sender_name: replyTarget.sender?.display_name || 'member',
            body: replyTarget.body,
            kind: replyTarget.kind,
            deleted_at: replyTarget.deleted_at,
          }
        : null,
      attachments: attachments.map((a, idx) => ({
        id: `temp-att-${nonce}-${idx}`,
        message_id: tempId,
        conversation_id: activeId,
        uploader_id: currentUserId,
        kind: a.kind,
        bucket: a.bucket as 'chat-media' | 'chat-audio',
        storage_path: a.storage_path,
        mime_type: a.mime_type,
        size_bytes: a.size_bytes,
        width: a.width,
        height: a.height,
        duration_ms: a.duration_ms,
        file_name: a.file_name,
        created_at: new Date().toISOString(),
        localPreviewUrl: previewMap.get(a.storage_path),
      })),
      reactions: [],
      deliveryStatus: 'sending',
    };

    setMessages((prev) => mergeMessages(prev, [optimistic]));
    await postMessageToServer(
      activeId,
      nonce,
      tempId,
      body,
      replyTarget?.id ?? null,
      attachments,
      musicUrl
    );
  };

  const handleRetry = (msg: MessageRecord) => {
    const nonce = msg.client_nonce || createClientNonce();
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, deliveryStatus: 'sending' } : m))
    );
    const attachments: UploadedMediaResult[] = (msg.attachments ?? []).map((a) => ({
      bucket: a.bucket,
      storage_path: a.storage_path,
      mime_type: a.mime_type,
      size_bytes: a.size_bytes,
      width: a.width,
      height: a.height,
      duration_ms: a.duration_ms,
      file_name: a.file_name,
      kind: a.kind,
    }));
    void postMessageToServer(
      msg.conversation_id,
      nonce,
      msg.id,
      msg.body || '',
      msg.reply_to_id,
      attachments
    );
  };

  const handleSaveEdit = async (messageId: string, newBody: string) => {
    const res = await fetch(`/api/messages/${messageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: newBody }),
    });
    const data = (await res.json()) as {
      message?: { id: string; body: string; edited_at: string };
      error?: string;
    };
    if (!res.ok || !data.message) throw new Error(data.error || 'Could not edit message.');
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, body: data.message!.body, edited_at: data.message!.edited_at }
          : m
      )
    );
  };

  const handleDelete = async (msg: MessageRecord) => {
    const prevSnapshot = messages;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id
          ? { ...m, body: null, music_meta: null, attachments: [], deleted_at: new Date().toISOString() }
          : m
      )
    );
    const res = await fetch(`/api/messages/${msg.id}`, { method: 'DELETE' });
    if (!res.ok) {
      setMessages(prevSnapshot);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    // Optimistic toggle
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const list = m.reactions ?? [];
        const has = list.some((r) => r.user_id === currentUserId && r.emoji === emoji);
        return {
          ...m,
          reactions: has
            ? list.filter((r) => !(r.user_id === currentUserId && r.emoji === emoji))
            : [
                ...list,
                {
                  message_id: messageId,
                  user_id: currentUserId,
                  emoji,
                  created_at: new Date().toISOString(),
                },
              ],
        };
      })
    );
    await fetch(`/api/messages/${messageId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    });
  };

  const handleTogglePin = async () => {
    if (!activeConversation) return;
    const nextPinned = !activeConversation.is_pinned;
    setConversations((prev) =>
      prev
        .map((c) => (c.id === activeConversation.id ? { ...c, is_pinned: nextPinned } : c))
        .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
    );
    await fetch(`/api/conversations/${activeConversation.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_pinned: nextPinned }),
    });
  };

  const handleToggleMute = async () => {
    if (!activeConversation) return;
    const nextMuted = !activeConversation.is_muted;
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? { ...c, is_muted: nextMuted } : c))
    );
    await fetch(`/api/conversations/${activeConversation.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_muted: nextMuted }),
    });
  };

  const gridCols = mediaOpen && activeConversation
    ? 'md:grid-cols-[270px_1fr] xl:grid-cols-[270px_1fr_280px]'
    : 'md:grid-cols-[280px_1fr]';

  return (
    <div className="space-y-2">
      {bannerError && (
        <div className="border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs">
          {bannerError}
        </div>
      )}

      <div className={`grid grid-cols-1 ${gridCols} gap-3 h-[calc(100dvh-185px)] min-h-[520px]`}>
        {/* Conversation list */}
        <div className={`${activeId ? 'hidden md:block' : 'block'} min-h-0 h-full`}>
          <ConversationList
            conversations={conversations}
            members={members}
            currentUserId={currentUserId}
            activeConversationId={activeId}
            onlineUserIds={onlineUserIds}
            avatarMap={avatarMap}
            loading={loadingConvs}
            onSelect={handleSelectConversation}
            onStartDm={handleStartDm}
            onCreateGroup={handleCreateGroup}
          />
        </div>

        {/* Active thread or empty state */}
        <div className={`${activeId ? 'block' : 'hidden md:block'} min-h-0 h-full`}>
          {activeConversation ? (
            <MessageThread
              key={activeConversation.id}
              conversation={activeConversation}
              messages={messages}
              currentUserId={currentUserId}
              onlineUserIds={onlineUserIds}
              lastSeenMap={lastSeenMap}
              avatarMap={avatarMap}
              typingUsers={typingUsers}
              connectionState={connectionState}
              loading={loadingMsgs}
              loadingOlder={loadingOlder}
              hasMore={hasMore}
              initialLastReadAt={initialLastReadAt}
              onBackMobile={() => {
                setActiveId(null);
                setMediaOpen(false);
                router.replace('/messages', { scroll: false });
              }}
              onLoadOlder={handleLoadOlder}
              onTogglePin={() => void handleTogglePin()}
              onToggleMute={() => void handleToggleMute()}
              onToggleMediaDrawer={() => setMediaOpen((v) => !v)}
              onReply={(m) => {
                setEditingMsg(null);
                setReplyTo(m);
              }}
              onEdit={(m) => {
                setReplyTo(null);
                setEditingMsg(m);
              }}
              onDelete={(m) => void handleDelete(m)}
              onRetry={handleRetry}
              onReact={(id, em) => void handleReact(id, em)}
              onOpenLightbox={(items, index) => setLightbox({ items, index })}
              composer={
                <MessageComposer
                  conversationId={activeConversation.id}
                  replyTo={replyTo}
                  editingMessage={editingMsg}
                  onCancelReply={() => setReplyTo(null)}
                  onCancelEdit={() => setEditingMsg(null)}
                  onTyping={notifyTyping}
                  onStopTyping={stopTyping}
                  onSendMessage={handleSendMessage}
                  onSaveEdit={handleSaveEdit}
                />
              }
            />
          ) : (
            <section className="retro-window h-full bg-[#fbf8f1] flex flex-col items-center justify-center p-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-full border border-[#26201a] bg-[#efe9dc] flex items-center justify-center">
                <MessageCircle className="w-6 h-6" />
              </div>
              <h2 className="font-gothic text-3xl">private messages</h2>
              <p className="text-xs club-muted max-w-sm">
                Pick a conversation on the left or start a new DM or private group chat with approved club members.
              </p>
            </section>
          )}
        </div>

        {/* Media gallery drawer */}
        {mediaOpen && activeConversation && (
          <div className="hidden xl:block min-h-0 h-full">
            <MediaGalleryDrawer
              conversationId={activeConversation.id}
              onClose={() => setMediaOpen(false)}
              onOpenLightbox={(items, index) => setLightbox({ items, index })}
            />
          </div>
        )}
      </div>

      {/* Mobile / tablet modal overlay for media gallery */}
      {mediaOpen && activeConversation && (
        <div
          className="xl:hidden fixed inset-0 z-40 bg-[#1a1816]/60 flex justify-end p-2"
          onClick={() => setMediaOpen(false)}
        >
          <div className="w-full max-w-sm h-full" onClick={(e) => e.stopPropagation()}>
            <MediaGalleryDrawer
              conversationId={activeConversation.id}
              onClose={() => setMediaOpen(false)}
              onOpenLightbox={(items, index) => setLightbox({ items, index })}
            />
          </div>
        </div>
      )}

      {lightbox && (
        <ImageLightbox
          items={lightbox.items}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
