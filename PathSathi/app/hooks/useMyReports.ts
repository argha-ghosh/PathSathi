// hooks/useMyReports.ts
// State for the My Reports screen: load list + submit a new report.
// All data lives on the server; there is no local store.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getMyReports, submitReport } from '../services/studentApi';
import type { CreateReportPayload, Report } from '../types/student';

interface State {
  status: 'loading' | 'success' | 'error';
  reports: Report[];
  error: string | null;
  refreshing: boolean;
  submitting: boolean;
  submitError: string | null;
}

type Action =
  | { type: 'FETCH_START'; silent: boolean }
  | { type: 'FETCH_SUCCESS'; reports: Report[] }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'SUBMIT_START' }
  | { type: 'SUBMIT_SUCCESS'; report: Report }
  | { type: 'SUBMIT_ERROR'; error: string }
  | { type: 'CLEAR_SUBMIT_ERROR' };

const initialState: State = {
  status: 'loading',
  reports: [],
  error: null,
  refreshing: false,
  submitting: false,
  submitError: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return action.silent
        ? { ...state, refreshing: true, error: null }
        : { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        status: 'success',
        reports: action.reports,
        error: null,
        refreshing: false,
      };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error, refreshing: false };
    case 'SUBMIT_START':
      return { ...state, submitting: true, submitError: null };
    case 'SUBMIT_SUCCESS':
      return {
        ...state,
        submitting: false,
        // Newest first
        reports: [action.report, ...state.reports],
      };
    case 'SUBMIT_ERROR':
      return { ...state, submitting: false, submitError: action.error };
    case 'CLEAR_SUBMIT_ERROR':
      return { ...state, submitError: null };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useMyReports() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const loadedRef = useRef(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START', silent: loadedRef.current });
    try {
      const reports = await getMyReports();
      if (mountedRef.current) {
        loadedRef.current = true;
        dispatch({ type: 'FETCH_SUCCESS', reports });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load reports.') });
      }
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const submit = useCallback(async (payload: CreateReportPayload): Promise<boolean> => {
    dispatch({ type: 'SUBMIT_START' });
    try {
      const report = await submitReport(payload);
      if (mountedRef.current) dispatch({ type: 'SUBMIT_SUCCESS', report });
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'SUBMIT_ERROR', error: messageOf(err, 'Failed to submit report.') });
      }
      return false;
    }
  }, []);

  return {
    ...state,
    refetch: () => void load(),
    submit,
    clearSubmitError: () => dispatch({ type: 'CLEAR_SUBMIT_ERROR' }),
  };
}
