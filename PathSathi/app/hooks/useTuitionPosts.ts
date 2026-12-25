// hooks/useTuitionPosts.ts
// Manages the tuition board list with filter state, 300 ms debounced search,
// pagination ("Load more"), and stale-response cancellation.
//
// Pagination behaviour:
//   - Changing any filter or pulling-to-refresh resets to page 1 and replaces data.
//   - loadMore() increments the page and appends results.
//   - allLoaded is true when items.length >= total, hiding the Load More button.
//
// Stale-response guard:
//   Each fetch is tagged with a monotonically incrementing generation counter.
//   When the response arrives, it is discarded if a newer fetch has already
//   been started. This prevents a slow page-1 response from overwriting the
//   results of a faster, later page-2 response.

import { useCallback, useEffect, useRef, useState } from 'react';
import { getTuitionPosts } from '../services/tutorApi';
import type { PostFilters, TuitionPost } from '../types/tutor';

const PAGE_SIZE = 20;
const EMPTY_FILTERS: PostFilters = { search: '' };

interface UseTuitionPostsReturn {
  data: TuitionPost[];
  total: number;
  loading: boolean;        // true only during the initial / filter-change fetch
  error: string | null;
  loadingMore: boolean;    // true while fetching the next page
  loadMoreError: string | null;
  allLoaded: boolean;      // true when data.length >= total
  filters: PostFilters;
  searchText: string;      // raw (non-debounced) text bound to TextInput
  setSearch: (text: string) => void;
  setFilter: (key: keyof Omit<PostFilters, 'search'>, value: string | number | undefined) => void;
  clearFilters: () => void;
  refetch: () => void;     // pull-to-refresh or Retry — resets to page 1
  loadMore: () => void;    // append next page
  hasActiveFilters: boolean;
}

export function useTuitionPosts(): UseTuitionPostsReturn {
  const [data,          setData]          = useState<TuitionPost[]>([]);
  const [total,         setTotal]         = useState(0);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);
  const [loadingMore,   setLoadingMore]   = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [filters,       setFilters]       = useState<PostFilters>(EMPTY_FILTERS);
  const [searchText,    setSearchText]    = useState('');
  // Page tracks the last page that was successfully loaded.
  // It is only advanced inside loadMore(), never inside fetchPage1().
  const [page, setPage] = useState(1);

  const mountedRef    = useRef(true);
  const debounceRef   = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Generation counter — incremented every time we start a fresh page-1 fetch.
  // loadMore fetches do NOT increment it; they carry the current generation.
  const generationRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Cancel a waiting search so it never fires after the screen is gone.
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // ── Fetch page 1 (called on mount, filter change, and pull-to-refresh) ──
  const fetchPage1 = useCallback(async () => {
    // Stamp this fetch with a new generation so any in-flight older fetch
    // will be ignored when it eventually resolves.
    generationRef.current += 1;
    const gen = generationRef.current;

    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    // A loadMore that is still running belongs to the old generation, so its
    // finally block will skip setLoadingMore(false). Reset it here instead,
    // otherwise loadingMore would stay true forever and block Load More.
    setLoadingMore(false);

    try {
      const result = await getTuitionPosts(filters, 1, PAGE_SIZE);
      if (!mountedRef.current || generationRef.current !== gen) return;
      setData(result.items);
      setTotal(result.total);
      setPage(1);
    } catch (err) {
      if (!mountedRef.current || generationRef.current !== gen) return;
      setError(err instanceof Error ? err.message : 'Failed to load posts.');
    } finally {
      if (mountedRef.current && generationRef.current === gen) setLoading(false);
    }
  }, [filters]);

  // Re-fetch from page 1 whenever filters change.
  useEffect(() => { void fetchPage1(); }, [fetchPage1]);

  // ── Load more (append next page) ─────────────────────────────────────────
  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    // Carry the current generation — if a filter change fires concurrently,
    // the generation will have advanced and this response will be dropped.
    const gen = generationRef.current;
    const nextPage = page + 1;

    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const result = await getTuitionPosts(filters, nextPage, PAGE_SIZE);
      if (!mountedRef.current || generationRef.current !== gen) return;
      setData((prev) => [...prev, ...result.items]);
      setTotal(result.total);
      setPage(nextPage);
    } catch (err) {
      if (!mountedRef.current || generationRef.current !== gen) return;
      setLoadMoreError(err instanceof Error ? err.message : 'Failed to load more posts.');
    } finally {
      if (mountedRef.current && generationRef.current === gen) setLoadingMore(false);
    }
  }, [filters, page, loadingMore]);

  // ── Search: debounce 300 ms ───────────────────────────────────────────────
  const setSearch = useCallback((text: string) => {
    setSearchText(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setFilters((prev) => ({ ...prev, search: text }));
      }
    }, 300);
  }, []);

  const setFilter = useCallback((
    key: keyof Omit<PostFilters, 'search'>,
    value: string | number | undefined,
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const clearFilters = useCallback(() => {
    // Cancel a waiting search, or it would fire 300 ms later and put the
    // old search text back into the filters.
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setSearchText('');
    setFilters(EMPTY_FILTERS);
  }, []);

  const allLoaded = data.length >= total && total > 0 && !loading;

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.subject      !== undefined ||
    filters.classLevel   !== undefined ||
    filters.area         !== undefined ||
    filters.minSalary    !== undefined ||
    filters.maxSalary    !== undefined;

  return {
    data,
    total,
    loading,
    error,
    loadingMore,
    loadMoreError,
    allLoaded,
    filters,
    searchText,
    setSearch,
    setFilter,
    clearFilters,
    refetch: fetchPage1,
    loadMore,
    hasActiveFilters,
  };
}
