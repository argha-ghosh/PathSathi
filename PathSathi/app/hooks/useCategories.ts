// hooks/useCategories.ts
// Loads subjects and class levels from GET /api/categories.
// Shared by the Tuition Board FilterSheet and the Edit Profile screen.

import { useCallback, useEffect, useRef, useState } from 'react';
import { getCategories } from '../services/tutorApi';

interface UseCategoriesReturn {
  subjects: string[];
  classLevels: string[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useCategories(): UseCategoriesReturn {
  const [subjects,    setSubjects]    = useState<string[]>([]);
  const [classLevels, setClassLevels] = useState<string[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await getCategories();
      if (!mountedRef.current) return;
      setSubjects(rows.filter((c) => c.type === 'subject').map((c) => c.name));
      setClassLevels(rows.filter((c) => c.type === 'class_level').map((c) => c.name));
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to load categories.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchCategories(); }, [fetchCategories]);

  return { subjects, classLevels, loading, error, retry: () => void fetchCategories() };
}

/**
 * Adds any selected value that is missing from the server's list (for example
 * a subject the admin deleted after I saved it), so it still shows as a
 * selected chip and I can tap it to remove it.
 */
export function withSelected(options: string[], selected: string[]): string[] {
  const missing = selected.filter((s) => !options.includes(s));
  return missing.length > 0 ? [...options, ...missing] : options;
}
