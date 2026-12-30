'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface PresenceEntry {
  userId: string;
  tabId: string;
  onlineAt: string;
}

const HEARTBEAT_INTERVAL_MS = 60_000;

/**
 * Tracks online club members across multiple tabs/devices using Supabase Realtime Presence
 * on `club:presence`, and sends throttled `/api/presence` heartbeats for accurate last_seen_at.
 */
export function usePresence(currentUserId: string | null) {
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [lastSeenMap, setLastSeenMap] = useState<Map<string, string>>(new Map());
  const tabIdRef = useRef<string>('');

  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!currentUserId) return;

    if (!tabIdRef.current) {
      tabIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const pingPresence = () => {
      fetch('/api/presence', { method: 'POST', keepalive: true }).catch(() => {
        // Non-fatal heartbeat failure
      });
    };

    const channel = supabase.channel('club:presence', {
      config: {
        presence: { key: currentUserId },
      },
    });

    const syncOnlineUsers = () => {
      const state = channel.presenceState<PresenceEntry>();
      const next = new Set<string>();
      for (const [key, metas] of Object.entries(state)) {
        if (Array.isArray(metas) && metas.length > 0) {
          next.add(key);
        }
      }
      setOnlineUserIds(next);
    };

    channel
      .on('presence', { event: 'sync' }, syncOnlineUsers)
      .on('presence', { event: 'join' }, syncOnlineUsers)
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        syncOnlineUsers();
        if (key && Array.isArray(leftPresences) && leftPresences.length > 0) {
          setLastSeenMap((prev) => {
            const copy = new Map(prev);
            copy.set(key, new Date().toISOString());
            return copy;
          });
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            userId: currentUserId,
            tabId: tabIdRef.current,
            onlineAt: new Date().toISOString(),
          });
          pingPresence();
        }
      });

    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        pingPresence();
      }
    }, HEARTBEAT_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        pingPresence();
      }
    };

    const handlePageHide = () => {
      pingPresence();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel);
    };
  }, [currentUserId, supabase]);

  return { onlineUserIds, lastSeenMap };
}
