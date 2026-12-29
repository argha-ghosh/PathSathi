// hooks/useModerationHistory.ts
// State for the Moderation History screen, managed with useReducer.
// Matches the pattern in hooks/useMyDocuments.ts.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getModerationHistory } from '../services/moderationApi';
import type { ModerationHistoryItem } from '../types/moderation';

const PAGE_SIZE = 15;

interface State {
  status: 'loading' | 'success' | 'error';
  items: ModerationHistoryItem[];
  total: number;
  page: number;
  error: string | null;
  refreshing: boolean;
  loadingMore: boolean;
  loadMoreError: string | null;
}

type Action =
  | { type: 'FETCH_START'; silent: boolean }
  | { type: 'FETCH_SUCCESS'; items: ModerationHistoryItem[]; total: number; page: number }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'LOAD_MORE_START' }
  | { type: 'LOAD_MORE_SUCCESS'; items: ModerationHistoryItem[]; total: number; page: number }
  | { type: 'LOAD_MORE_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  items: [],
  total: 0,
  page: 1,
  error: null,
  refreshing: false,
  loadingMore: false,
  loadMoreError: null,
};

function mergeUnique(
  existing: ModerationHistoryItem[],
  incoming: ModerationHistoryItem[],
): ModerationHistoryItem[] {
  const seen = new Set(existing.map((i) => i.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return action.silent
        ? { ...state, refreshing: true, loadMoreError: null }
        : { ...state, status: 'loading', error: null, loadMoreError: null };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        status: 'success',
        items: action.items,
        total: action.total,
        page: action.page,
        error: null,
        refreshing: false,
        loadingMore: false,
        loadMoreError: null,
      };
    case 'FETCH_ERROR':
      return {
        ...state,
        status: state.items.length > 0 ? 'success' : 'error',
        error: action.error,
        refreshing: false,
        loadingMore: false,
      };
    case 'LOAD_MORE_START':
      return { ...state, loadingMore: true, loadMoreError: null };
    case 'LOAD_MORE_SUCCESS':
      return {
        ...state,
        items: mergeUnique(state.items, action.items),
        total: action.total,
        page: action.page,
        loadingMore: false,
        loadMoreError: null,
      };
    case 'LOAD_MORE_ERROR':
      return { ...state, loadingMore: false, loadMoreError: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useModerationHistory() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadFirstPage = useCallback(async () => {
    dispatch({ type: 'FETCH_START', silent: loadedOnceRef.current });
    try {
      const result = await getModerationHistory(1, PAGE_SIZE);
      if (mountedRef.current) {
        loadedOnceRef.current = true;
        dispatch({
          type: 'FETCH_SUCCESS',
          items: result.items,
          total: result.total,
          page: result.page,
        });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({
          type: 'FETCH_ERROR',
          error: messageOf(err, 'Failed to load moderation history.'),
        });
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFirstPage();
    }, [loadFirstPage]),
  );

  const hasMore = state.items.length < state.total;

  const loadMore = useCallback(async () => {
    if (state.loadingMore || state.refreshing || !hasMore) return;
    const nextPage = state.page + 1;
    dispatch({ type: 'LOAD_MORE_START' });
    try {
      const result = await getModerationHistory(nextPage, PAGE_SIZE);
      if (mountedRef.current) {
        dispatch({
          type: 'LOAD_MORE_SUCCESS',
          items: result.items,
          total: result.total,
          page: result.page,
        });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({
          type: 'LOAD_MORE_ERROR',
          error: messageOf(err, 'Failed to load more records.'),
        });
      }
    }
  }, [state.loadingMore, state.refreshing, state.page, hasMore]);

  return {
    ...state,
    hasMore,
    refresh: () => void loadFirstPage(),
    loadMore: () => void loadMore(),
  };
}
