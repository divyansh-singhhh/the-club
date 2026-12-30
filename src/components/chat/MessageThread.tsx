'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Pin,
  Reply,
  RotateCcw,
  Search,
  SmilePlus,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ConversationSummary,
  MessageRecord,
  TypingUser,
} from '@/lib/chat/types';
import {
  aggregateReactions,
  computeFirstUnreadMessageId,
  formatMessageTime,
  formatRelativeLastSeen,
  formatTypingLabel,
  getDateSeparatorLabel,
  isSameDay,
  shouldGroupWithPrevious,
} from '@/lib/chat/helpers';
import type { ConnectionState } from '@/hooks/useConversationRealtime';
import Avatar from '@/components/Avatar';
import MusicCard from './MusicCard';
import AudioPlayer from './AudioPlayer';
import type { LightboxItem } from './ImageLightbox';

const REACTION_CHOICES = ['❤️', '😂', '🔥', '👍', '✨', '😮', '🎵'];

export default function MessageThread({
  conversation,
  messages,
  currentUserId,
  onlineUserIds,
  lastSeenMap,
  avatarMap,
  typingUsers,
  connectionState,
  loading,
  loadingOlder,
  hasMore,
  initialLastReadAt,
  onBackMobile,
  onLoadOlder,
  onTogglePin,
  onToggleMute,
  onToggleMediaDrawer,
  onReply,
  onEdit,
  onDelete,
  onRetry,
  onReact,
  onOpenLightbox,
  composer,
}: {
  conversation: ConversationSummary;
  messages: MessageRecord[];
  currentUserId: string;
  onlineUserIds: Set<string>;
  lastSeenMap: Map<string, string>;
  avatarMap: Record<string, string>;
  typingUsers: TypingUser[];
  connectionState: ConnectionState;
  loading: boolean;
  loadingOlder: boolean;
  hasMore: boolean;
  initialLastReadAt: string | null;
  onBackMobile: () => void;
  onLoadOlder: () => Promise<void>;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onToggleMediaDrawer: () => void;
  onReply: (msg: MessageRecord) => void;
  onEdit: (msg: MessageRecord) => void;
  onDelete: (msg: MessageRecord) => void;
  onRetry: (msg: MessageRecord) => void;
  onReact: (messageId: string, emoji: string) => void;
  onOpenLightbox: (items: LightboxItem[], index: number) => void;
  composer: React.ReactNode;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevScrollHeightRef = useRef<number | null>(null);
  const nearBottomRef = useRef(true);
  const prevMsgCountRef = useRef(0);

  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MessageRecord[]>([]);
  const [searching, setSearching] = useState(false);
  const [reactionPickerId, setReactionPickerId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const otherMember = useMemo(
    () =>
      conversation.type === 'dm'
        ? conversation.members.find((m) => m.user_id !== currentUserId)
        : undefined,
    [conversation, currentUserId]
  );

  const headerTitle =
    conversation.type === 'group'
      ? conversation.title || 'Group chat'
      : otherMember?.display_name || 'Direct message';

  const headerAvatar = otherMember?.avatar_path
    ? avatarMap[otherMember.avatar_path]
    : otherMember?.avatar_url || null;

  const isOtherOnline = otherMember ? onlineUserIds.has(otherMember.user_id) : false;
  const groupOnlineCount = useMemo(
    () =>
      conversation.members.filter(
        (m) => m.user_id !== currentUserId && onlineUserIds.has(m.user_id)
      ).length,
    [conversation.members, currentUserId, onlineUserIds]
  );

  const lastSeenIso = otherMember
    ? lastSeenMap.get(otherMember.user_id) || otherMember.last_seen_at
    : null;

  const firstUnreadId = useMemo(
    () => computeFirstUnreadMessageId(messages, currentUserId, initialLastReadAt),
    [messages, currentUserId, initialLastReadAt]
  );

  // Build ordered lightbox list for all images in current thread
  const allThreadImages: LightboxItem[] = useMemo(() => {
    const out: LightboxItem[] = [];
    for (const msg of messages) {
      if (msg.deleted_at) continue;
      for (const att of msg.attachments ?? []) {
        if (att.kind === 'image' && (att.signedUrl || att.localPreviewUrl)) {
          out.push({
            id: att.id,
            src: att.signedUrl || att.localPreviewUrl!,
            fileName: att.file_name,
            authorName: msg.sender?.display_name,
            attachmentId: att.id.startsWith('temp-') ? undefined : att.id,
          });
        }
      }
    }
    return out;
  }, [messages]);

  // Preserve scroll position when prepending older messages
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el || prevScrollHeightRef.current === null) return;
    const delta = el.scrollHeight - prevScrollHeightRef.current;
    if (delta > 0) {
      el.scrollTop = el.scrollTop + delta;
    }
    prevScrollHeightRef.current = null;
  }, [messages.length]);

  // Auto-scroll to bottom on initial load or new message if user was near bottom
  useEffect(() => {
    if (loading) return;
    const countIncreased = messages.length > prevMsgCountRef.current;
    const lastMsg = messages[messages.length - 1];
    const isMine = lastMsg?.sender_id === currentUserId;

    if (prevMsgCountRef.current === 0 || (countIncreased && (nearBottomRef.current || isMine))) {
      bottomRef.current?.scrollIntoView({
        behavior: prevMsgCountRef.current === 0 ? 'auto' : 'smooth',
      });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages, loading, currentUserId]);

  // In-chat server search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!searchOpen || q.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/conversations/${conversation.id}/messages?q=${encodeURIComponent(q)}`
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { messages?: MessageRecord[] };
        if (!cancelled) setSearchResults(data.messages ?? []);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [conversation.id, searchOpen, searchQuery]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distFromBottom < 120;
    setShowScrollBtn(distFromBottom > 240);

    if (el.scrollTop < 60 && hasMore && !loadingOlder && prevScrollHeightRef.current === null) {
      prevScrollHeightRef.current = el.scrollHeight;
      void onLoadOlder();
    }
  };

  const jumpToMessage = (messageId: string) => {
    const target = document.getElementById(`msg-${messageId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightId(messageId);
      window.setTimeout(() => setHighlightId((cur) => (cur === messageId ? null : cur)), 1800);
    }
  };

  const copyMessage = async (msg: MessageRecord) => {
    if (!msg.body) return;
    try {
      await navigator.clipboard.writeText(msg.body);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === msg.id ? null : cur)), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  // Determine read receipt status for my latest messages
  const getReadReceipt = (msg: MessageRecord) => {
    if (msg.deliveryStatus === 'sending') {
      return { label: 'Sending…', read: false, failed: false };
    }
    if (msg.deliveryStatus === 'failed') {
      return { label: 'Failed', read: false, failed: true };
    }
    const others = conversation.members.filter((m) => m.user_id !== currentUserId);
    const msgTime = new Date(msg.created_at).getTime();
    const readers = others.filter((m) => new Date(m.last_read_at).getTime() >= msgTime);
    if (readers.length > 0) {
      const readAt = formatMessageTime(readers[0].last_read_at);
      return {
        label:
          conversation.type === 'dm'
            ? `Read ${readAt}`
            : `Read by ${readers.length}`,
        read: true,
        failed: false,
      };
    }
    return { label: 'Sent', read: false, failed: false };
  };

  const typingLabel = formatTypingLabel(typingUsers.map((u) => u.displayName));

  return (
    <section className="retro-window flex flex-col h-full bg-[#fbf8f1] min-h-0 relative">
      {/* Header */}
      <header className="border-b border-[#26201a] bg-[#d6cec0] px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to conversations"
            className="md:hidden retro-btn p-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {otherMember ? (
            <Link href={`/members/${otherMember.username}`} className="shrink-0">
              <Avatar name={headerTitle} src={headerAvatar} size="sm" online={isOtherOnline} />
            </Link>
          ) : (
            <Avatar name={headerTitle} size="sm" online={groupOnlineCount > 0} />
          )}

          <div className="min-w-0">
            <h2 className="text-sm font-bold leading-tight truncate flex items-center gap-1.5">
              {otherMember ? (
                <Link href={`/members/${otherMember.username}`} className="hover:underline truncate">
                  {headerTitle}
                </Link>
              ) : (
                <span className="truncate">{headerTitle}</span>
              )}
              {connectionState === 'reconnecting' && (
                <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-[#f4dedc] border border-[#9a4a46]">
                  reconnecting…
                </span>
              )}
            </h2>
            <p className="text-[11px] club-muted truncate">
              {typingLabel ? (
                <span className="font-bold">{typingLabel}</span>
              ) : conversation.type === 'dm' ? (
                isOtherOnline ? (
                  'Online now'
                ) : (
                  formatRelativeLastSeen(lastSeenIso)
                )
              ) : (
                `${conversation.members.length} members · ${groupOnlineCount} online`
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            title="Search in conversation"
            aria-label="Search messages"
            className={`retro-btn p-1.5 ${searchOpen ? 'bg-[#fbf8f1] border-[#7a1212]' : ''}`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePin}
            title={conversation.is_pinned ? 'Unpin conversation' : 'Pin conversation'}
            aria-label="Pin conversation"
            className={`retro-btn p-1.5 ${conversation.is_pinned ? 'bg-[#fbf8f1] border-[#7a1212]' : ''}`}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title={conversation.is_muted ? 'Unmute conversation' : 'Mute conversation'}
            aria-label="Mute conversation"
            className="retro-btn p-1.5"
          >
            {conversation.is_muted ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleMediaDrawer}
            title="Conversation media gallery"
            aria-label="Media gallery"
            className="retro-btn p-1.5"
          >
            <ImageIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Search bar inside conversation */}
      {searchOpen && (
        <div className="border-b border-[#d6cec0] bg-[#efe9dc] p-2 space-y-2 shrink-0 animate-fade-in">
          <div className="flex items-center gap-1.5">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                if (next.trim().length < 2) setSearchResults([]);
              }}
              placeholder="Search messages in this chat..."
              autoFocus
              className="flex-1 border border-[#26201a] bg-[#fbf8f1] px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              aria-label="Close search"
              className="retro-btn p-1.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {searchQuery.trim().length >= 2 && (
            <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
              {searching ? (
                <p className="club-muted px-1">Searching…</p>
              ) : searchResults.length === 0 ? (
                <p className="club-muted px-1">No matching messages.</p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => jumpToMessage(res.id)}
                    className="w-full text-left p-1.5 rounded border border-[#d6cec0] bg-[#fbf8f1] hover:border-[#7a1212] cursor-pointer"
                  >
                    <span className="font-bold mr-1.5">{res.sender?.display_name || 'member'}:</span>
                    <span className="line-clamp-1">{res.body}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Messages scroller */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1 min-h-0"
      >
        {loading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}
              >
                <div className="h-10 w-48 sm:w-64 rounded-lg bg-[#e6dfd1] animate-pulse" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 text-xs club-muted space-y-1.5">
            <p className="font-gothic text-2xl">say hello</p>
            <p>Send a message, drop a photo, or share a song from Spotify, YT Music, Apple Music, or SoundCloud.</p>
          </div>
        ) : (
          <>
            {hasMore && (
              <div className="flex justify-center pb-2">
                <button
                  type="button"
                  disabled={loadingOlder}
                  onClick={() => {
                    if (scrollerRef.current) {
                      prevScrollHeightRef.current = scrollerRef.current.scrollHeight;
                    }
                    void onLoadOlder();
                  }}
                  className="retro-btn text-[11px] px-3 py-1 inline-flex items-center gap-1.5"
                >
                  {loadingOlder && <Loader2 className="w-3 h-3 animate-spin" />}
                  load older messages
                </button>
              </div>
            )}

            {messages.map((msg, idx) => {
              const prev = messages[idx - 1];
              const showDate = !prev || !isSameDay(prev.created_at, msg.created_at);
              const showUnread = firstUnreadId === msg.id;
              const grouped = !showDate && !showUnread && shouldGroupWithPrevious(prev, msg);
              const isMine = msg.sender_id === currentUserId;
              const reactions = aggregateReactions(msg.reactions, currentUserId);
              const receipt = isMine ? getReadReceipt(msg) : null;
              const imageAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'image');
              const audioAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'audio');
              const senderAvatar = msg.sender?.avatar_path
                ? avatarMap[msg.sender.avatar_path]
                : msg.sender?.avatar_url || null;

              return (
                <div key={msg.id}>
                  {showDate && (
                    <div className="flex items-center gap-2 my-3">
                      <div className="flex-1 border-t border-[#d6cec0]" />
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-[#d6cec0] bg-[#efe9dc] club-muted">
                        {getDateSeparatorLabel(msg.created_at)}
                      </span>
                      <div className="flex-1 border-t border-[#d6cec0]" />
                    </div>
                  )}

                  {showUnread && (
                    <div className="flex items-center gap-2 my-2.5">
                      <div className="flex-1 border-t border-[#7a1212]" />
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#f4dedc] border border-[#7a1212]">
                        new messages
                      </span>
                      <div className="flex-1 border-t border-[#7a1212]" />
                    </div>
                  )}

                  <div
                    id={`msg-${msg.id}`}
                    className={`group flex items-end gap-2 ${
                      isMine ? 'justify-end' : 'justify-start'
                    } ${grouped ? 'mt-0.5' : 'mt-3'} ${
                      highlightId === msg.id ? 'bg-[#f4dedc]/70 rounded p-1 -m-1 transition-colors' : ''
                    } animate-msg-in`}
                  >
                    {!isMine && (
                      <div className="w-7 shrink-0">
                        {!grouped && (
                          <Avatar
                            name={msg.sender?.display_name || 'M'}
                            src={senderAvatar}
                            size="xs"
                          />
                        )}
                      </div>
                    )}

                    <div
                      className={`flex flex-col max-w-[82%] sm:max-w-[70%] min-w-0 ${
                        isMine ? 'items-end' : 'items-start'
                      }`}
                    >
                      {!grouped && !isMine && conversation.type === 'group' && (
                        <span className="text-[10px] font-bold club-muted mb-0.5 px-1">
                          {msg.sender?.display_name || 'member'}
                        </span>
                      )}

                      {/* Hover action toolbar */}
                      {!msg.deleted_at && msg.deliveryStatus !== 'sending' && (
                        <div
                          className={`opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5 mb-0.5 ${
                            isMine ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setReactionPickerId((cur) => (cur === msg.id ? null : msg.id))
                              }
                              title="React"
                              aria-label="React"
                              className="p-1 rounded hover:bg-[#e6dfd1] cursor-pointer"
                            >
                              <SmilePlus className="w-3.5 h-3.5" />
                            </button>
                            {reactionPickerId === msg.id && (
                              <div
                                className={`absolute bottom-full mb-1 z-30 retro-window bg-[#fbf8f1] p-1 flex gap-0.5 ${
                                  isMine ? 'right-0' : 'left-0'
                                }`}
                              >
                                {REACTION_CHOICES.map((em) => (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => {
                                      onReact(msg.id, em);
                                      setReactionPickerId(null);
                                    }}
                                    className="w-7 h-7 rounded hover:bg-[#e6dfd1] text-sm cursor-pointer"
                                  >
                                    {em}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onReply(msg)}
                            title="Reply"
                            aria-label="Reply"
                            className="p-1 rounded hover:bg-[#e6dfd1] cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                          {msg.body && (
                            <button
                              type="button"
                              onClick={() => void copyMessage(msg)}
                              title={copiedId === msg.id ? 'Copied!' : 'Copy'}
                              aria-label="Copy message"
                              className="p-1 rounded hover:bg-[#e6dfd1] cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {isMine && msg.body && (
                            <button
                              type="button"
                              onClick={() => onEdit(msg)}
                              title="Edit"
                              aria-label="Edit message"
                              className="p-1 rounded hover:bg-[#e6dfd1] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => onDelete(msg)}
                              title="Delete"
                              aria-label="Delete message"
                              className="p-1 rounded hover:bg-[#f4dedc] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      {/* Reply quote */}
                      {msg.reply_preview && (
                        <button
                          type="button"
                          onClick={() => jumpToMessage(msg.reply_preview!.id)}
                          className="mb-1 px-2.5 py-1 rounded border-l-2 border-[#7a1212] bg-[#efe9dc] text-left text-[11px] max-w-full cursor-pointer hover:bg-[#e6dfd1]"
                        >
                          <span className="font-bold block truncate">
                            {msg.reply_preview.sender_name}
                          </span>
                          <span className="club-muted line-clamp-1">
                            {msg.reply_preview.deleted_at
                              ? 'Message deleted'
                              : msg.reply_preview.body || 'Attachment'}
                          </span>
                        </button>
                      )}

                      {/* Message bubble / deleted tombstone */}
                      {msg.deleted_at ? (
                        <div className="px-3 py-1.5 rounded-md border border-dashed border-[#9b9082] bg-[#efe9dc] text-xs italic club-muted">
                          Message deleted
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-w-full">
                          {msg.body && (
                            <div
                              className={`px-3 py-2 rounded-lg border text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                isMine
                                  ? 'bg-[#e6d5d2] border-[#7a1212] rounded-br-sm'
                                  : 'bg-[#efe9dc] border-[#26201a] rounded-bl-sm'
                              } ${msg.deliveryStatus === 'sending' ? 'opacity-70' : ''}`}
                            >
                              {msg.body}
                            </div>
                          )}

                          {/* Image gallery grid */}
                          {imageAttachments.length > 0 && (
                            <div
                              className={`grid gap-1.5 ${
                                imageAttachments.length === 1
                                  ? 'grid-cols-1 max-w-xs'
                                  : 'grid-cols-2 max-w-sm'
                              }`}
                            >
                              {imageAttachments.map((att) => {
                                const src = att.signedUrl || att.localPreviewUrl;
                                const lbIndex = allThreadImages.findIndex((i) => i.id === att.id);
                                return src ? (
                                  <button
                                    key={att.id}
                                    type="button"
                                    onClick={() =>
                                      lbIndex >= 0 && onOpenLightbox(allThreadImages, lbIndex)
                                    }
                                    className="overflow-hidden rounded-md border border-[#26201a] bg-[#e6dfd1] cursor-pointer hover:opacity-95 transition-opacity"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={src}
                                      alt={att.file_name}
                                      loading="lazy"
                                      className={`w-full object-cover ${
                                        imageAttachments.length === 1
                                          ? 'max-h-72'
                                          : 'h-36'
                                      }`}
                                    />
                                  </button>
                                ) : (
                                  <div
                                    key={att.id}
                                    className="h-32 rounded-md border border-[#26201a] bg-[#e6dfd1] flex items-center justify-center text-xs club-muted"
                                  >
                                    loading photo…
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Private audio attachments */}
                          {audioAttachments.map((att) => (
                            <AudioPlayer
                              key={att.id}
                              attachmentId={att.id}
                              src={att.signedUrl}
                              fileName={att.file_name}
                              initialDurationMs={att.duration_ms}
                            />
                          ))}

                          {/* Music link card */}
                          {msg.music_meta && (
                            <MusicCard
                              metadata={msg.music_meta}
                              sharedBy={msg.sender?.display_name}
                            />
                          )}
                        </div>
                      )}

                      {/* Reaction pills */}
                      {reactions.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {reactions.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={() => onReact(msg.id, r.emoji)}
                              className={`text-[11px] px-1.5 py-0.5 rounded-full border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                r.reactedByMe
                                  ? 'bg-[#f4dedc] border-[#7a1212] font-bold'
                                  : 'bg-[#efe9dc] border-[#26201a] hover:bg-[#e6dfd1]'
                              }`}
                            >
                              <span>{r.emoji}</span>
                              <span>{r.count}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Timestamp, edited & delivery/read status */}
                      <div className="flex items-center gap-1.5 mt-0.5 px-1 text-[10px] club-muted">
                        <span>{formatMessageTime(msg.created_at)}</span>
                        {msg.edited_at && !msg.deleted_at && <span>· edited</span>}
                        {receipt && (
                          <span
                            title={receipt.label}
                            className="inline-flex items-center gap-0.5"
                          >
                            {receipt.failed ? (
                              <button
                                type="button"
                                onClick={() => onRetry(msg)}
                                className="inline-flex items-center gap-0.5 font-bold underline cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> retry
                              </button>
                            ) : receipt.read ? (
                              <>
                                <CheckCheck className="w-3 h-3" />
                                <span className="hidden sm:inline">{receipt.label}</span>
                              </>
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {/* Animated three-dot typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 pt-2 animate-fade-in">
            <div className="px-3 py-2 rounded-lg border border-[#26201a] bg-[#efe9dc] inline-flex items-center gap-2 text-xs">
              <span className="typing-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span className="club-muted text-[11px]">{typingLabel}</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Scroll to latest floating button */}
      {showScrollBtn && (
        <button
          type="button"
          onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label="Scroll to latest messages"
          className="retro-btn absolute right-4 bottom-24 px-2.5 py-1.5 rounded-full text-xs inline-flex items-center gap-1 shadow-md z-10"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">latest</span>
        </button>
      )}

      {composer}
    </section>
  );
}
