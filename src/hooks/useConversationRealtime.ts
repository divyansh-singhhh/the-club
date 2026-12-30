'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { MessageRecord, ReactionRecord } from '@/lib/chat/types';

export type ConnectionState = 'connecting' | 'live' | 'reconnecting';

interface UseConversationRealtimeOptions {
  conversationId: string | null;
  onMessageChange: (payload: {
    eventType: 'INSERT' | 'UPDATE';
    row: Partial<MessageRecord> & { id: string; conversation_id: string };
  }) => void;
  onReactionChange: (payload: {
    eventType: 'INSERT' | 'DELETE';
    row: ReactionRecord;
  }) => void;
  onMemberReadChange: (payload: {
    userId: string;
    lastReadAt: string;
    lastReadMessageId: string | null;
  }) => void;
  onReconnect: () => void;
}

/**
 * Manages RLS-filtered Postgres Changes subscriptions for the active conversation,
 * tracking connection health and triggering catch-up sync after network drops.
 */
export function useConversationRealtime({
  conversationId,
  onMessageChange,
  onReactionChange,
  onMemberReadChange,
  onReconnect,
}: UseConversationRealtimeOptions) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const supabase = useMemo(() => createClient(), []);
  const hadSubscribedOnceRef = useRef(false);

  const callbacksRef = useRef({
    onMessageChange,
    onReactionChange,
    onMemberReadChange,
    onReconnect,
  });

  useEffect(() => {
    callbacksRef.current = {
      onMessageChange,
      onReactionChange,
      onMemberReadChange,
      onReconnect,
    };
  });

  useEffect(() => {
    if (!conversationId) return;

    hadSubscribedOnceRef.current = false;

    const channel = supabase
      .channel(`conv-db:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as Partial<MessageRecord> & { id: string; conversation_id: string };
            if (row?.id) {
              callbacksRef.current.onMessageChange({
                eventType: payload.eventType,
                row,
              });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_reactions',
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as ReactionRecord;
            if (row?.message_id) {
              callbacksRef.current.onReactionChange({ eventType: 'INSERT', row });
            }
          } else if (payload.eventType === 'DELETE') {
            const row = payload.old as ReactionRecord;
            if (row?.message_id) {
              callbacksRef.current.onReactionChange({ eventType: 'DELETE', row });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversation_members',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as {
            user_id?: string;
            last_read_at?: string;
            last_read_message_id?: string | null;
          };
          if (row?.user_id && row?.last_read_at) {
            callbacksRef.current.onMemberReadChange({
              userId: row.user_id,
              lastReadAt: row.last_read_at,
              lastReadMessageId: row.last_read_message_id ?? null,
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('live');
          if (hadSubscribedOnceRef.current) {
            callbacksRef.current.onReconnect();
          } else {
            hadSubscribedOnceRef.current = true;
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnectionState('reconnecting');
        }
      });

    const handleOnline = () => {
      callbacksRef.current.onReconnect();
    };

    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
      supabase.removeChannel(channel);
    };
  }, [conversationId, supabase]);

  return { connectionState };
}
