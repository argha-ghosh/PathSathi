// context/reports.tsx
// Global state for Moderator reports queue.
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
import { decideReport, getReports } from '../services/moderationApi';
import type {
  ModerationReport,
  ReportAction,
  ReportDecisionResponse,
  ReportFilters,
} from '../types/moderation';

interface State {
  status: 'loading' | 'success' | 'error';
  reports: ModerationReport[];
  error: string | null;
  refreshing: boolean;
  submittingId: string | null;
}

type Action =
  | { type: 'FETCH_START'; silent: boolean }
  | { type: 'FETCH_SUCCESS'; reports: ModerationReport[] }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'SUBMIT_START'; id: string }
  | { type: 'SUBMIT_SUCCESS'; report: ModerationReport }
  | { type: 'SUBMIT_END' };

const initialState: State = {
  status: 'loading',
  reports: [],
  error: null,
  refreshing: false,
  submittingId: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return action.silent
        ? { ...state, refreshing: true }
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
      return {
        ...state,
        status: state.reports.length > 0 ? 'success' : 'error',
        error: action.error,
        refreshing: false,
      };
    case 'SUBMIT_START':
      return { ...state, submittingId: action.id };
    case 'SUBMIT_SUCCESS':
      return {
        ...state,
        submittingId: null,
        reports: state.reports.map((item) =>
          item.id === action.report.id ? action.report : item,
        ),
      };
    case 'SUBMIT_END':
      return { ...state, submittingId: null };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

interface ReportsContextValue extends State {
  refreshReports: (filters?: ReportFilters) => Promise<void>;
  resolveReport: (
    reportId: string,
    action: ReportAction,
    note?: string,
  ) => Promise<ReportDecisionResponse>;
}

const ReportsContext = createContext<ReportsContextValue | null>(null);

export function ReportsProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshReports = useCallback(async (filters?: ReportFilters) => {
    dispatch({ type: 'FETCH_START', silent: loadedOnceRef.current });
    try {
      const reports = await getReports(filters);
      if (mountedRef.current) {
        loadedOnceRef.current = true;
        dispatch({ type: 'FETCH_SUCCESS', reports });
      }
    } catch (err) {
      if (mountedRef.current) {
        dispatch({
          type: 'FETCH_ERROR',
          error: messageOf(err, 'Failed to load reports.'),
        });
      }
    }
  }, []);

  const resolveReport = useCallback(
    async (
      reportId: string,
      action: ReportAction,
      note?: string,
    ): Promise<ReportDecisionResponse> => {
      dispatch({ type: 'SUBMIT_START', id: reportId });
      try {
        const result = await decideReport(reportId, action, note);
        if (mountedRef.current) {
          dispatch({ type: 'SUBMIT_SUCCESS', report: result.report });
        }
        return result;
      } catch (err) {
        if (mountedRef.current) {
          dispatch({ type: 'SUBMIT_END' });
        }
        throw err;
      }
    },
    [],
  );

  return (
    <ReportsContext.Provider
      value={{
        ...state,
        refreshReports,
        resolveReport,
      }}
    >
      {children}
    </ReportsContext.Provider>
  );
}

export function useReports() {
  const context = useContext(ReportsContext);
  if (!context) {
    throw new Error('ReportsProvider is missing.');
  }
  return context;
}
