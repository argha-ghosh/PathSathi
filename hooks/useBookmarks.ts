// hooks/useBookmarks.ts
// In-memory bookmark store (session only).
// Replace the store with AsyncStorage for persistence across restarts.
import { useCallback, useState } from 'react';

// Module-level store — shared across all hook instances
const BOOKMARKS_STORE = new Set<string>();

export function useBookmarks() {
  // Local state triggers re-renders when bookmarks change
  const [, forceUpdate] = useState(0);

  const isBookmarked = useCallback((tutorId: string): boolean => {
    return BOOKMARKS_STORE.has(tutorId);
  }, []);

  const toggleBookmark = useCallback((tutorId: string): void => {
    if (BOOKMARKS_STORE.has(tutorId)) {
      BOOKMARKS_STORE.delete(tutorId);
    } else {
      BOOKMARKS_STORE.add(tutorId);
    }
    forceUpdate((n) => n + 1); // force re-render
  }, []);

  const bookmarkedIds = useCallback((): string[] => {
    return Array.from(BOOKMARKS_STORE);
  }, []);

  const clearAll = useCallback((): void => {
    BOOKMARKS_STORE.clear();
    forceUpdate((n) => n + 1);
  }, []);

  return { isBookmarked, toggleBookmark, bookmarkedIds, clearAll };
}
