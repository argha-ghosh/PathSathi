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
  withdrawing: string | null;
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

  useFocusEffect(
    useCallback(() => {
      void fetchApplications();
    }, [fetchApplications]),
  );

  const withdraw = useCallback(async (id: string): Promise<boolean> => {
    setWithdrawing(id);
    setWithdrawError(null);
    try {
      await withdrawApplication(id);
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

export function filterByStatus(
  apps: Application[],
  status: ApplicationStatus | 'all',
): Application[] {
  if (status === 'all') return apps;
  return apps.filter((a) => a.status === status);
}
