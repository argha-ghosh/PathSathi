// hooks/useUserWarnings.ts
// State for the User Warnings screen (strike system), managed with useReducer.
// Loads one user's warning history, issues a warning and revokes a warning.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getUserWarnings, issueWarning, revokeWarning } from '../services/moderationApi';
import type { UserWarnings, Warning, WarningSeverity } from '../types/moderation';

interface State {
  status: 'loading' | 'success' | 'error';
  data: UserWarnings | null;
  error: string | null;
  refreshing: boolean;
  issuing: boolean;
  issueError: string | null;
  justEscalated: boolean; // the warning I just gave was the one that escalated
  revokingId: string | null;
  revokeError: string | null;
}

type Action =
  | { type: 'FETCH_START'; silent: boolean }
  | { type: 'FETCH_SUCCESS'; data: UserWarnings }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'ISSUE_START' }
  | { type: 'WARNING_ADDED'; warning: Warning; activeWarnings: number; escalated: boolean }
  | { type: 'ISSUE_ERROR'; error: string }
  | { type: 'REVOKE_START'; id: string }
  | { type: 'WARNING_REVOKED'; warning: Warning; activeWarnings: number }
  | { type: 'REVOKE_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  data: null,
  error: null,
  refreshing: false,
  issuing: false,
  issueError: null,
  justEscalated: false,
  revokingId: null,
  revokeError: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      // silent = keep showing the current history while refreshing.
      return action.silent
        ? { ...state, refreshing: true }
        : { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return { ...state, status: 'success', data: action.data, error: null, refreshing: false };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error, refreshing: false };

    case 'ISSUE_START':
      return { ...state, issuing: true, issueError: null, justEscalated: false };
    case 'WARNING_ADDED':
      return {
        ...state,
        issuing: false,
        justEscalated: action.escalated,
        data: state.data && {
          ...state.data,
          warnings: [action.warning, ...state.data.warnings], // newest first
          activeCount: action.activeWarnings,
          hasOpenEscalation: state.data.hasOpenEscalation || action.escalated,
        },
      };
    case 'ISSUE_ERROR':
      return { ...state, issuing: false, issueError: action.error };

    case 'REVOKE_START':
      return { ...state, revokingId: action.id, revokeError: null };
    case 'WARNING_REVOKED':
      return {
        ...state,
        revokingId: null,
        justEscalated: false, // the count changed, so use the general banner text
        data: state.data && {
          ...state.data,
          warnings: state.data.warnings.map((w) =>
            w.id === action.warning.id ? action.warning : w,
          ),
          activeCount: action.activeWarnings,
        },
      };
    case 'REVOKE_ERROR':
      return { ...state, revokingId: null, revokeError: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useUserWarnings(userId: string) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START', silent: loadedOnceRef.current });
    try {
      const data = await getUserWarnings(userId);
      if (mountedRef.current) {
        loadedOnceRef.current = true;
        dispatch({ type: 'FETCH_SUCCESS', data });
      }
    } catch (err) {
      if (mountedRef.current) {
        loadedOnceRef.current = false; // Retry shows the spinner again
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load warnings.') });
      }
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const issue = useCallback(async (
    reason: string,
    severity: WarningSeverity,
  ): Promise<boolean> => {
    dispatch({ type: 'ISSUE_START' });
    try {
      const result = await issueWarning(userId, reason, severity);
      if (mountedRef.current) {
        dispatch({
          type: 'WARNING_ADDED',
          warning: result.warning,
          activeWarnings: result.activeWarnings,
          escalated: result.escalated,
        });
      }
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'ISSUE_ERROR', error: messageOf(err, 'Could not issue the warning.') });
      }
      return false;
    }
  }, [userId]);

  const revoke = useCallback(async (warningId: string) => {
    dispatch({ type: 'REVOKE_START', id: warningId });
    try {
      const result = await revokeWarning(warningId);
      if (mountedRef.current) {
        dispatch({
          type: 'WARNING_REVOKED',
          warning: result.warning,
          activeWarnings: result.activeWarnings,
        });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'REVOKE_ERROR', error: messageOf(err, 'Could not revoke the warning.') });
        // e.g. 409: another moderator revoked it meanwhile — show the truth.
        void load();
      }
    }
  }, [load]);

  return { ...state, refetch: () => void load(), issue, revoke };
}
