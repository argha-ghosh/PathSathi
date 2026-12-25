// hooks/useMyApplications.ts
// Loads the tutor's applications and handles withdrawing one.
//
// - Loads every time the screen comes into focus (useFocusEffect), so the
//   list is fresh after applying or withdrawing on the post screen.
// - Only the very first load shows the full-screen spinner; later focus
//   refreshes update the list quietly.
// - withdraw() calls DELETE /api/applications/:id, which returns 204 with no
//   body, so we remove the item from our own list on success.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getMyApplications, withdrawApplication } from '../services/tutorApi';
import type { Application, ApplicationStatus } from '../types/tutor';

interface UseMyApplicationsReturn {
  data: Application[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  withdraw: (id: string) => Promise<boolean>;
  withdrawing: string | null; // id of the application being withdrawn
  withdrawError: string | null;
}

export function useMyApplications(): UseMyApplicationsReturn {
  const [data, setData] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchApplications = useCallback(async () => {
    // Spinner only before the first successful load.
    if (!loadedOnceRef.current) setLoading(true);
    setError(null);
    try {
      const apps = await getMyApplications();
      if (mountedRef.current) {
        setData(apps);
        loadedOnceRef.current = true;
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(
          err instanceof Error ? err.message : 'Failed to load applications.',
        );
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  // Runs on first open and every time the screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      void fetchApplications();
    }, [fetchApplications]),
  );

  const withdraw = useCallback(async (id: string): Promise<boolean> => {
    setWithdrawing(id);
    setWithdrawError(null);
    try {
      await withdrawApplication(id); // 204, no body
      if (mountedRef.current) {
        setData((prev) => prev.filter((a) => a.id !== id));
      }
      return true;
    } catch (err) {
      if (mountedRef.current) {
        setWithdrawError(
          err instanceof Error ? err.message : 'Failed to withdraw application.',
        );
        // e.g. 409: it was accepted/rejected meanwhile — show the new status.
        void fetchApplications();
      }
      return false;
    } finally {
      if (mountedRef.current) setWithdrawing(null);
    }
  }, [fetchApplications]);

  return {
    data,
    loading,
    error,
    refetch: fetchApplications,
    withdraw,
    withdrawing,
    withdrawError,
  };
}

/** Filter helper – used by the applications screen for status tabs. */
export function filterByStatus(
  apps: Application[],
  status: ApplicationStatus | 'all',
): Application[] {
  if (status === 'all') return apps;
  return apps.filter((a) => a.status === status);
}
