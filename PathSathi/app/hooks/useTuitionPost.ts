// hooks/useTuitionPost.ts
// Loads one tuition post for the post detail screen.
//
// - Loads every time the screen comes into focus (useFocusEffect), so a post
//   that was closed meanwhile shows as Closed when you come back.
// - Only the first load shows the full-screen spinner; later refreshes are quiet.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getTuitionPost } from '../services/tutorApi';
import type { TuitionPost } from '../types/tutor';

interface UseTuitionPostReturn {
  data: TuitionPost | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useTuitionPost(id: string): UseTuitionPostReturn {
  const [data, setData] = useState<TuitionPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchPost = useCallback(async () => {
    if (!loadedOnceRef.current) setLoading(true);
    setError(null);
    try {
      const post = await getTuitionPost(id);
      if (mountedRef.current) {
        setData(post);
        loadedOnceRef.current = true;
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to load post.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void fetchPost();
    }, [fetchPost]),
  );

  return { data, loading, error, refetch: () => void fetchPost() };
}
