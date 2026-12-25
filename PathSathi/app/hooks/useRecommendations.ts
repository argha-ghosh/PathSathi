// hooks/useRecommendations.ts
// State for the Recommended list on the Tuition Board, managed with useReducer.
//
// - load()     — page 1. Runs on first open, on every focus (e.g. after
//                saving preferences or applying), and on pull-to-refresh.
// - loadMore() — appends the next page.
//
// Ignoring old responses:
//   Every page-1 load gets a new "generation" number. A response (page 1 or
//   load-more) is used only if its generation is still the current one, so a
//   slow old response can never overwrite newer data.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getRecommendations } from '../services/tutorApi';
import type { RecommendationsPage, RecommendedPost } from '../types/tutor';

const PAGE_SIZE = 20;

interface State {
  status: 'loading' | 'success' | 'error';
  items: RecommendedPost[];
  total: number;
  maxScore: number;
  hasPreferences: boolean;
  error: string | null;
  page: number;               // last page loaded
  refreshing: boolean;        // pull-to-refresh / focus refresh
  loadingMore: boolean;
  loadMoreError: string | null;
}

type Action =
  | { type: 'LOAD_START'; silent: boolean }
  | { type: 'LOAD_SUCCESS'; data: RecommendationsPage }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'MORE_START' }
  | { type: 'MORE_SUCCESS'; data: RecommendationsPage; page: number }
  | { type: 'MORE_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  items: [],
  total: 0,
  maxScore: 0,
  hasPreferences: false,
  error: null,
  page: 1,
  refreshing: false,
  loadingMore: false,
  loadMoreError: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD_START':
      return {
        ...state,
        // silent: keep showing the current list while it refreshes
        status: action.silent ? state.status : 'loading',
        refreshing: action.silent,
        error: null,
        // A load-more from the old generation will be ignored, so it can
        // never switch this off itself — reset it here.
        loadingMore: false,
        loadMoreError: null,
      };
    case 'LOAD_SUCCESS':
      return {
        ...state,
        status: 'success',
        items: action.data.items,
        total: action.data.total,
        maxScore: action.data.maxScore,
        hasPreferences: action.data.hasPreferences,
        page: 1,
        refreshing: false,
      };
    case 'LOAD_ERROR':
      return { ...state, status: 'error', error: action.error, refreshing: false };
    case 'MORE_START':
      return { ...state, loadingMore: true, loadMoreError: null };
    case 'MORE_SUCCESS': {
      // Skip any post we already show (the list can shift between pages).
      const seen = new Set(state.items.map((p) => p.id));
      return {
        ...state,
        items: [...state.items, ...action.data.items.filter((p) => !seen.has(p.id))],
        total: action.data.total,
        maxScore: action.data.maxScore,
        page: action.page,
        loadingMore: false,
      };
    }
    case 'MORE_ERROR':
      return { ...state, loadingMore: false, loadMoreError: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useRecommendations() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const generationRef = useRef(0);
  const loadedOnceRef = useRef(false);
  const mountedRef    = useRef(true);
  // Latest state for loadMore, so it never reads an old value.
  const stateRef      = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    generationRef.current += 1;
    const gen = generationRef.current;
    dispatch({ type: 'LOAD_START', silent: loadedOnceRef.current });
    try {
      const data = await getRecommendations(1, PAGE_SIZE);
      if (!mountedRef.current || gen !== generationRef.current) return; // old response
      loadedOnceRef.current = true;
      dispatch({ type: 'LOAD_SUCCESS', data });
    } catch (err) {
      if (!mountedRef.current || gen !== generationRef.current) return;
      dispatch({ type: 'LOAD_ERROR', error: messageOf(err, 'Failed to load recommendations.') });
    }
  }, []);

  const loadMore = useCallback(async () => {
    const s = stateRef.current;
    if (s.loadingMore || s.status !== 'success' || s.items.length >= s.total) return;
    const gen = generationRef.current;    // belongs to the current page-1 load
    const nextPage = s.page + 1;
    dispatch({ type: 'MORE_START' });
    try {
      const data = await getRecommendations(nextPage, PAGE_SIZE);
      if (!mountedRef.current || gen !== generationRef.current) return; // old response
      dispatch({ type: 'MORE_SUCCESS', data, page: nextPage });
    } catch (err) {
      if (!mountedRef.current || gen !== generationRef.current) return;
      dispatch({ type: 'MORE_ERROR', error: messageOf(err, 'Failed to load more.') });
    }
  }, []);

  // First open, and every time the Board screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return {
    ...state,
    allLoaded: state.items.length >= state.total,
    refetch: () => void load(),
    loadMore: () => void loadMore(),
  };
}
