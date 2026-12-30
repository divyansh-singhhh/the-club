'use client';

import { useMemo, useState } from 'react';
import { MessageSquarePlus, Pin, Search, Users, X } from 'lucide-react';
import type { ClubMember, ConversationSummary } from '@/lib/chat/types';
import { formatShortTimestamp } from '@/lib/chat/helpers';
import Avatar from '@/components/Avatar';

function getConversationTitle(conv: ConversationSummary, currentUserId: string): string {
  if (conv.type === 'group') return conv.title || 'Group chat';
  const other = conv.members.find((m) => m.user_id !== currentUserId);
  return other?.display_name || conv.title || 'Direct message';
}

export default function ConversationList({
  conversations,
  members,
  currentUserId,
  activeConversationId,
  onlineUserIds,
  avatarMap,
  loading,
  onSelect,
  onStartDm,
  onCreateGroup,
}: {
  conversations: ConversationSummary[];
  members: ClubMember[];
  currentUserId: string;
  activeConversationId: string | null;
  onlineUserIds: Set<string>;
  avatarMap: Record<string, string>;
  loading: boolean;
  onSelect: (id: string) => void;
  onStartDm: (memberId: string) => Promise<void>;
  onCreateGroup: (title: string, memberIds: string[]) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState<'closed' | 'dm' | 'group'>('closed');
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const otherMembers = useMemo(
    () => members.filter((m) => m.id !== currentUserId),
    [members, currentUserId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const title = getConversationTitle(c, currentUserId).toLowerCase();
      const preview = (c.last_message_preview || '').toLowerCase();
      const memberMatch = c.members.some(
        (m) =>
          m.display_name.toLowerCase().includes(q) || m.username.toLowerCase().includes(q)
      );
      return title.includes(q) || preview.includes(q) || memberMatch;
    });
  }, [conversations, currentUserId, search]);

  const pinned = filtered.filter((c) => c.is_pinned);
  const regular = filtered.filter((c) => !c.is_pinned);

  const handleToggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim() || selectedIds.length === 0) {
      setModalError('Enter a group name and select at least one member.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      await onCreateGroup(groupTitle.trim(), selectedIds);
      setGroupTitle('');
      setSelectedIds([]);
      setModalMode('closed');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not create group.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderRow = (conv: ConversationSummary) => {
    const isActive = conv.id === activeConversationId;
    const title = getConversationTitle(conv, currentUserId);
    const other =
      conv.type === 'dm'
        ? conv.members.find((m) => m.user_id !== currentUserId)
        : undefined;
    const isOnline =
      conv.type === 'dm'
        ? other
          ? onlineUserIds.has(other.user_id)
          : false
        : conv.members.some(
            (m) => m.user_id !== currentUserId && onlineUserIds.has(m.user_id)
          );
    const avatarSrc = other?.avatar_path
      ? avatarMap[other.avatar_path]
      : other?.avatar_url || null;

    return (
      <button
        key={conv.id}
        type="button"
        onClick={() => onSelect(conv.id)}
        className={`w-full text-left flex items-center gap-2.5 px-2.5 py-2.5 rounded border transition-colors cursor-pointer ${
          isActive
            ? 'bg-[#e6dfd1] border-[#7a1212] shadow-[0_1px_0_rgba(122,18,18,0.2)]'
            : 'bg-[#fbf8f1] border-transparent hover:border-[#26201a] hover:bg-[#f2ece0]'
        }`}
      >
        <Avatar name={title} src={avatarSrc} size="md" online={isOnline} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-bold truncate flex items-center gap-1">
              {conv.is_pinned && <Pin className="w-3 h-3 shrink-0" />}
              {conv.type === 'group' && <Users className="w-3 h-3 shrink-0 opacity-70" />}
              <span className="truncate">{title}</span>
            </span>
            <span className="text-[10px] club-muted shrink-0">
              {formatShortTimestamp(conv.last_message_at || conv.created_at)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <p className={`text-[11px] truncate ${conv.unread_count > 0 ? 'font-bold' : 'club-muted'}`}>
              {conv.last_message_preview || 'No messages yet'}
            </p>
            {conv.unread_count > 0 && (
              <span className="club-badge shrink-0">
                {conv.unread_count > 99 ? '99+' : conv.unread_count}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <section className="retro-window flex flex-col h-full bg-[#efe9dc]">
      <div className="retro-titlebar flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider">conversations</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setModalMode('dm');
            }}
            title="New direct message"
            className="retro-btn p-1 inline-flex items-center gap-1 text-[10px]"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setModalMode('group');
            }}
            title="New group chat"
            className="retro-btn p-1 inline-flex items-center gap-1 text-[10px]"
          >
            <Users className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-2 border-b border-[#d6cec0] bg-[#e6dfd1]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 club-muted pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats..."
            className="w-full border border-[#26201a] bg-[#fbf8f1] pl-8 pr-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 rounded bg-[#e6dfd1] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 px-3 space-y-2 text-xs club-muted">
            <p className="font-bold">No conversations yet</p>
            <p>Start a private DM or create a group with club members.</p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalMode('dm')}
                className="retro-btn px-3 py-1.5 font-bold"
              >
                new dm
              </button>
              <button
                type="button"
                onClick={() => setModalMode('group')}
                className="retro-btn px-3 py-1.5"
              >
                new group
              </button>
            </div>
          </div>
        ) : (
          <>
            {pinned.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wider font-bold club-muted px-1">
                  pinned
                </p>
                {pinned.map(renderRow)}
              </div>
            )}
            {regular.length > 0 && (
              <div className="space-y-1">
                {pinned.length > 0 && (
                  <p className="text-[10px] uppercase tracking-wider font-bold club-muted px-1 pt-1">
                    recent
                  </p>
                )}
                {regular.map(renderRow)}
              </div>
            )}
          </>
        )}
      </div>

      {/* New DM / Group Modal */}
      {modalMode !== 'closed' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1a1816]/60 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setModalMode('closed')}
        >
          <div
            className="retro-window w-full max-w-md bg-[#fbf8f1]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="retro-titlebar flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider">
                {modalMode === 'dm' ? 'start a direct message' : 'create a private group'}
              </span>
              <button
                type="button"
                onClick={() => setModalMode('closed')}
                aria-label="Close"
                className="retro-btn p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {modalError && (
              <p className="mx-3 mt-3 border border-[#9a4a46] bg-[#f4dedc] px-2.5 py-1.5 text-xs">
                {modalError}
              </p>
            )}

            {modalMode === 'dm' ? (
              <div className="p-3 max-h-80 overflow-y-auto space-y-1.5">
                {otherMembers.length === 0 ? (
                  <p className="text-xs club-muted py-4 text-center">
                    No other approved members yet. Invite friends from Admin Desk!
                  </p>
                ) : (
                  otherMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={submitting}
                      onClick={async () => {
                        setSubmitting(true);
                        setModalError(null);
                        try {
                          await onStartDm(m.id);
                          setModalMode('closed');
                        } catch (err) {
                          setModalError(err instanceof Error ? err.message : 'Failed to start DM');
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                      className="w-full flex items-center gap-2.5 p-2 rounded border border-[#26201a] bg-[#efe9dc] hover:bg-[#e6dfd1] text-left text-xs cursor-pointer"
                    >
                      <Avatar
                        name={m.display_name}
                        src={m.avatar_path ? avatarMap[m.avatar_path] : m.avatar_url}
                        size="sm"
                        online={onlineUserIds.has(m.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold truncate">{m.display_name}</p>
                        <p className="text-[11px] club-muted truncate">@{m.username}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <form onSubmit={handleCreateGroupSubmit} className="p-3 space-y-3 text-xs">
                <div>
                  <label className="block font-bold mb-1" htmlFor="group-title">
                    group name
                  </label>
                  <input
                    id="group-title"
                    type="text"
                    required
                    maxLength={80}
                    value={groupTitle}
                    onChange={(e) => setGroupTitle(e.target.value)}
                    placeholder="e.g. Late Night Music Club"
                    className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2"
                  />
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  <p className="font-bold">select members ({selectedIds.length} chosen)</p>
                  {otherMembers.map((m) => {
                    const checked = selectedIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className={`flex items-center gap-2.5 p-2 rounded border cursor-pointer ${
                          checked ? 'bg-[#e6dfd1] border-[#7a1212]' : 'bg-[#fbf8f1] border-[#26201a]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleMember(m.id)}
                          className="accent-[#7a1212]"
                        />
                        <Avatar
                          name={m.display_name}
                          src={m.avatar_path ? avatarMap[m.avatar_path] : m.avatar_url}
                          size="xs"
                          online={onlineUserIds.has(m.id)}
                        />
                        <span className="truncate font-bold">{m.display_name}</span>
                        <span className="club-muted truncate">@{m.username}</span>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  disabled={submitting || !groupTitle.trim() || selectedIds.length === 0}
                  className="retro-btn w-full py-2 font-bold disabled:opacity-50"
                >
                  {submitting ? 'creating...' : 'create group'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
