'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePresence } from '@/hooks/usePresence';

interface PresenceContextValue {
  onlineUserIds: Set<string>;
  lastSeenMap: Map<string, string>;
  totalUnread: number;
  setTotalUnread: (count: number) => void;
  refreshUnread: () => Promise<void>;
}

const PresenceContext = createContext<PresenceContextValue>({
  onlineUserIds: new Set(),
  lastSeenMap: new Map(),
  totalUnread: 0,
  setTotalUnread: () => {},
  refreshUnread: async () => {},
});

export function PresenceProvider({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const { onlineUserIds, lastSeenMap } = usePresence(userId);
  const [totalUnread, setTotalUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    try {
      const res = await fetch('/api/conversations');
      if (!res.ok) return;
      const data = (await res.json()) as {
        conversations?: Array<{ unread_count?: number }>;
      };
      const sum = (data.conversations ?? []).reduce(
        (acc, c) => acc + Number(c.unread_count ?? 0),
        0
      );
      setTotalUnread(sum);
    } catch {
      // Ignore transient errors (e.g., before migrations are applied)
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void refreshUnread();
    }, 50);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshUnread();
      }
    }, 45_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [refreshUnread]);

  return (
    <PresenceContext.Provider
      value={{ onlineUserIds, lastSeenMap, totalUnread, setTotalUnread, refreshUnread }}
    >
      {children}
    </PresenceContext.Provider>
  );
}

export function useClubPresence() {
  return useContext(PresenceContext);
}
