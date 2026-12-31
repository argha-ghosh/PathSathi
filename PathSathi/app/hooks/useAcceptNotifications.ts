import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { getAcceptNotifications, markNotificationsSeen } from '../services/tutorApi';
import type { AcceptNotification } from '../types/tutor';

const CHECK_EVERY_MS = 30_000;

interface UseAcceptNotificationsReturn {
  items: AcceptNotification[];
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

    setItems([]);
    try {
      await markNotificationsSeen(ids);
    } catch {
      // Not saved on the server: load again so the banner comes back.
      void refresh();
    }
  }, [items, refresh]);

  return { items, refresh, markAllSeen };
}
