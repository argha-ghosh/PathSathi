// hooks/useAcceptNotifications.ts
// "Your application was accepted" notifications for the tutor.
//
// - Used once, in app/(tutor)/_layout.tsx, so the banner and the tab badge
//   share the same list.
// - Checks the server when the tutor area opens, every 30 seconds while the
//   app is open, and again when the app comes back from the background.
// - markAllSeen() sends ONLY the ids we are showing, then clears the list.
//   An acceptance that arrives later is therefore never hidden by mistake.
// - Errors are ignored quietly: a missed check is simply retried on the next
//   tick, and the tutor can still see the status on the Applications tab.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { getAcceptNotifications, markNotificationsSeen } from '../services/tutorApi';
import type { AcceptNotification } from '../types/tutor';

const CHECK_EVERY_MS = 30_000; // 30 seconds

interface UseAcceptNotificationsReturn {
  items: AcceptNotification[];   // newest first
  refresh: () => Promise<void>;
  markAllSeen: () => Promise<void>;
}

export function useAcceptNotifications(): UseAcceptNotificationsReturn {
  const [items, setItems] = useState<AcceptNotification[]>([]);

  const mountedRef = useRef(true);
  const loadingRef = useRef(false); // stops two checks running at once
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const list = await getAcceptNotifications();
      if (mountedRef.current) setItems(list);
    } catch {
      // Quiet: try again on the next check.
    } finally {
      loadingRef.current = false;
    }
  }, []);

  // First check, then every 30 s, but only while the app is in front.
  useEffect(() => {
    void refresh();

    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, CHECK_EVERY_MS);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });

    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);

  const markAllSeen = useCallback(async () => {
    const ids = items.map((n) => n.applicationId);
    if (ids.length === 0) return;

    setItems([]); // hide at once; the server call follows
    try {
      await markNotificationsSeen(ids);
    } catch {
      // Not saved on the server: load again so the banner comes back.
      void refresh();
    }
  }, [items, refresh]);

  return { items, refresh, markAllSeen };
}
