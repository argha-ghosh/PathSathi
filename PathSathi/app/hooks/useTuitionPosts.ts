import { useCallback, useEffect, useRef, useState } from 'react';
import { getTuitionPosts } from '../services/tutorApi';
import type { PostFilters, TuitionPost } from '../types/tutor';

const PAGE_SIZE = 20;
const EMPTY_FILTERS: PostFilters = { search: '' };

interface UseTuitionPostsReturn {
  data: TuitionPost[];
  total: number;
  loading: boolean;
  error: string | null;
  loadingMore: boolean;
  loadMoreError: string | null;
  allLoaded: boolean;
  filters: PostFilters;
  searchText: string;
  setSearch: (text: string) => void;
  setFilter: (key: keyof Omit<PostFilters, 'search'>, value: string | number | undefined) => void;
  clearFilters: () => void;
  refetch: () => void;
  loadMore: () => void;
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
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const fetchPage1 = useCallback(async () => {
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

  useEffect(() => { void fetchPage1(); }, [fetchPage1]);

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
