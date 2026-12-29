// context/moderation.tsx
// Global state for Moderator dashboard counts and pending tutor verifications.
// Powered by useReducer + real API calls via services/moderationApi.ts.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type PropsWithChildren,
} from 'react';
import {
  decideTutorVerification,
  getDashboardStats,
  getPendingTutors,
} from '../services/moderationApi';
import type { DashboardStats, PendingTutor } from '../types/moderation';

type LoadStatus = 'loading' | 'success' | 'error';

interface State {
  dashboardStatus: LoadStatus;
  dashboard: DashboardStats | null;
  dashboardError: string | null;
  dashboardRefreshing: boolean;

  tutorsStatus: LoadStatus;
  tutors: PendingTutor[];
  tutorsError: string | null;
  tutorsRefreshing: boolean;

  decidingId: string | null;
}

type Action =
  | { type: 'DASHBOARD_START'; silent: boolean }
  | { type: 'DASHBOARD_SUCCESS'; data: DashboardStats }
  | { type: 'DASHBOARD_ERROR'; error: string }
  | { type: 'TUTORS_START'; silent: boolean }
  | { type: 'TUTORS_SUCCESS'; items: PendingTutor[] }
  | { type: 'TUTORS_ERROR'; error: string }
  | { type: 'DECIDE_START'; id: string }
  | { type: 'DECIDE_SUCCESS'; id: string }
  | { type: 'DECIDE_END' };

const initialState: State = {
  dashboardStatus: 'loading',
  dashboard: null,
  dashboardError: null,
  dashboardRefreshing: false,

  tutorsStatus: 'loading',
  tutors: [],
  tutorsError: null,
  tutorsRefreshing: false,

  decidingId: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'DASHBOARD_START':
      return action.silent
        ? { ...state, dashboardRefreshing: true }
        : { ...state, dashboardStatus: 'loading', dashboardError: null };
    case 'DASHBOARD_SUCCESS':
      return {
        ...state,
        dashboardStatus: 'success',
        dashboard: action.data,
        dashboardError: null,
        dashboardRefreshing: false,
      };
    case 'DASHBOARD_ERROR':
      return {
        ...state,
        dashboardStatus: state.dashboard ? 'success' : 'error',
        dashboardError: action.error,
        dashboardRefreshing: false,
      };
    case 'TUTORS_START':
      return action.silent
        ? { ...state, tutorsRefreshing: true }
        : { ...state, tutorsStatus: 'loading', tutorsError: null };
    case 'TUTORS_SUCCESS':
      return {
        ...state,
        tutorsStatus: 'success',
        tutors: action.items,
        tutorsError: null,
        tutorsRefreshing: false,
      };
    case 'TUTORS_ERROR':
      return {
        ...state,
        tutorsStatus: state.tutors.length > 0 ? 'success' : 'error',
        tutorsError: action.error,
        tutorsRefreshing: false,
      };
    case 'DECIDE_START':
      return { ...state, decidingId: action.id };
    case 'DECIDE_SUCCESS':
      return {
        ...state,
        decidingId: null,
        tutors: state.tutors.filter((t) => t.id !== action.id),
      };
    case 'DECIDE_END':
      return { ...state, decidingId: null };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

interface ModerationContextValue extends State {
  refreshDashboard: () => Promise<void>;
  refreshTutors: () => Promise<void>;
  decideTutor: (
    userId: string,
    decision: 'approved' | 'rejected',
    reason?: string,
  ) => Promise<PendingTutor>;
}

const ModerationContext = createContext<ModerationContextValue | null>(null);

export function ModerationProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  const dashboardLoadedRef = useRef(false);
  const tutorsLoadedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshDashboard = useCallback(async () => {
    dispatch({ type: 'DASHBOARD_START', silent: dashboardLoadedRef.current });
    try {
      const data = await getDashboardStats();
      if (mountedRef.current) {
        dashboardLoadedRef.current = true;
        dispatch({ type: 'DASHBOARD_SUCCESS', data });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({
          type: 'DASHBOARD_ERROR',
          error: messageOf(err, 'Failed to load dashboard counts.'),
        });
      }
    }
  }, []);

  const refreshTutors = useCallback(async () => {
    dispatch({ type: 'TUTORS_START', silent: tutorsLoadedRef.current });
    try {
      const items = await getPendingTutors();
      if (mountedRef.current) {
        tutorsLoadedRef.current = true;
        dispatch({ type: 'TUTORS_SUCCESS', items });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({
          type: 'TUTORS_ERROR',
          error: messageOf(err, 'Failed to load pending tutors.'),
        });
      }
    }
  }, []);

  const decideTutor = useCallback(
    async (
      userId: string,
      decision: 'approved' | 'rejected',
      reason?: string,
    ): Promise<PendingTutor> => {
      dispatch({ type: 'DECIDE_START', id: userId });
      try {
        const updated = await decideTutorVerification(userId, decision, reason);
        if (mountedRef.current) {
          dispatch({ type: 'DECIDE_SUCCESS', id: userId });
        }
        // Keep dashboard counts fresh after every decision.
        void refreshDashboard();
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          dispatch({ type: 'DECIDE_END' });
        }
        throw err;
      }
    },
    [refreshDashboard],
  );

  return (
    <ModerationContext.Provider
      value={{
        ...state,
        refreshDashboard,
        refreshTutors,
        decideTutor,
      }}
    >
      {children}
    </ModerationContext.Provider>
  );
}

export function useModeration() {
  const context = useContext(ModerationContext);
  if (!context) {
    throw new Error('ModerationProvider is missing.');
  }
  return context;
}
