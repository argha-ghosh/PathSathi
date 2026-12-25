// hooks/usePreferences.ts
// Loads and saves my recommendation preferences.
//   GET /api/tutors/me/preferences → null if never saved
//   PUT /api/tutors/me/preferences → saved values (400 if invalid)

import { useCallback, useEffect, useRef, useState } from 'react';
import { getMyPreferences, saveMyPreferences } from '../services/tutorApi';
import type { TutorPreferences } from '../types/tutor';

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function usePreferences() {
  const [data,      setData]      = useState<TutorPreferences | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [saving,    setSaving]    = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const prefs = await getMyPreferences();
      if (mountedRef.current) setData(prefs);
    } catch (err) {
      if (mountedRef.current) setError(messageOf(err, 'Failed to load your preferences.'));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = useCallback(async (prefs: TutorPreferences): Promise<boolean> => {
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await saveMyPreferences(prefs);
      if (mountedRef.current) setData(saved);
      return true;
    } catch (err) {
      if (mountedRef.current) setSaveError(messageOf(err, 'Could not save your preferences.'));
      return false;
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }, []);

  return { data, loading, error, retry: () => void load(), saving, saveError, save };
}
