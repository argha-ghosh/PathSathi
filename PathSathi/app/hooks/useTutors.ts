// hooks/useTutors.ts
// State for the Find Tutors screen, managed with useReducer.
// The screen owns the filter inputs and calls fetch(filters); this hook only
// owns request state, so the list always shows loading / error+Retry /
// empty / success.

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getTutors } from '../services/studentApi';
import type { TutorFilters, TutorProfilePublic } from '../types/student';

interface State {
  status: 'loading' | 'success' | 'error';
  tutors: TutorProfilePublic[];
  total: number;
  error: string | null;
}

type Action =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; tutors: TutorProfilePublic[]; total: number }
  | { type: 'FETCH_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  tutors: [],
  total: 0,
  error: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return { status: 'success', tutors: action.tutors, total: action.total, error: null };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useTutors() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetch = useCallback(async (filters: TutorFilters) => {
    dispatch({ type: 'FETCH_START' });
    try {
      const page = await getTutors(filters);
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_SUCCESS', tutors: page.items, total: page.total });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load tutors.') });
      }
    }
  }, []);

  return { ...state, fetch };
}
