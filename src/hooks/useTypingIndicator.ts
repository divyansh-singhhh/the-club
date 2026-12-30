'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { TypingUser } from '@/lib/chat/types';

const TYPING_EXPIRY_MS = 3500;
const TYPING_THROTTLE_MS = 1400;

interface TypingPayload {
  userId: string;
  displayName: string;
}

/**
 * Ephemeral typing indicator using Supabase Realtime Broadcast on `chat:<conversationId>`.
 * Never writes keystrokes to Postgres. Auto-clears on inactivity, send, switch, or unmount.
 */
export function useTypingIndicator(
  conversationId: string | null,
  currentUserId: string,
  currentDisplayName: string
) {
  const [state, setState] = useState<{ convId: string | null; users: TypingUser[] }>({
    convId: null,
    users: [],
  });
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const lastEmitRef = useRef<number>(0);
  const stopTimerRef = useRef<number | null>(null);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase.channel(`chat:${conversationId}`, {
      config: {
        broadcast: { self: false },
      },
    });

    channel
      .on('broadcast', { event: 'typing:start' }, ({ payload }) => {
        const data = payload as TypingPayload | undefined;
        if (!data?.userId || data.userId === currentUserId) return;
        const expiresAt = Date.now() + TYPING_EXPIRY_MS;
        setState((prev) => {
          const base = prev.convId === conversationId ? prev.users : [];
          const filtered = base.filter((u) => u.userId !== data.userId);
          return {
            convId: conversationId,
            users: [
              ...filtered,
              {
                userId: data.userId,
                displayName: data.displayName || 'Someone',
                expiresAt,
              },
            ],
          };
        });
      })
      .on('broadcast', { event: 'typing:stop' }, ({ payload }) => {
        const data = payload as TypingPayload | undefined;
        if (!data?.userId) return;
        setState((prev) => {
          if (prev.convId !== conversationId) return prev;
          return {
            convId: conversationId,
            users: prev.users.filter((u) => u.userId !== data.userId),
          };
        });
      })
      .subscribe();

    channelRef.current = channel;

    const sweeper = window.setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        if (prev.convId !== conversationId) return prev;
        const active = prev.users.filter((u) => u.expiresAt > now);
        return active.length === prev.users.length ? prev : { convId: conversationId, users: active };
      });
    }, 1000);

    return () => {
      window.clearInterval(sweeper);
      if (stopTimerRef.current) {
        window.clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      channel
        .send({
          type: 'broadcast',
          event: 'typing:stop',
          payload: { userId: currentUserId, displayName: currentDisplayName },
        })
        .catch(() => {});
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, currentDisplayName, supabase]);

  const typingUsers = state.convId === conversationId ? state.users : [];

  const stopTyping = useCallback(() => {
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    lastEmitRef.current = 0;
    channelRef.current
      ?.send({
        type: 'broadcast',
        event: 'typing:stop',
        payload: { userId: currentUserId, displayName: currentDisplayName },
      })
      .catch(() => {});
  }, [currentUserId, currentDisplayName]);

  const notifyTyping = useCallback(() => {
    const channel = channelRef.current;
    if (!channel) return;

    const now = Date.now();
    if (now - lastEmitRef.current >= TYPING_THROTTLE_MS) {
      lastEmitRef.current = now;
      channel
        .send({
          type: 'broadcast',
          event: 'typing:start',
          payload: { userId: currentUserId, displayName: currentDisplayName },
        })
        .catch(() => {});
    }

    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
    }
    stopTimerRef.current = window.setTimeout(() => {
      stopTyping();
    }, TYPING_EXPIRY_MS - 600);
  }, [currentUserId, currentDisplayName, stopTyping]);

  return { typingUsers, notifyTyping, stopTyping };
}
