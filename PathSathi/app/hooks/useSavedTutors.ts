// hooks/useSavedTutors.ts
// Server-backed replacement for the old in-memory useBookmarks.
// Saved tutors live only in the saved_tutors table via the API — never in
// AsyncStorage or module state.
//
// Reducer state:
//   status    'loading' | 'success' | 'error' for the saved list
//   tutors    the saved tutors, newest save first
//   mutating  tutor id currently being saved/unsaved (buttons disable)

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getSavedTutors, saveTutor, unsaveTutor } from '../services/studentApi';
import type { TutorProfilePublic } from '../types/student';

interface State {
  status: 'loading' | 'success' | 'error';
  tutors: TutorProfilePublic[];
  error: string | null;
  mutatingId: string | null;
}

type Action =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; tutors: TutorProfilePublic[] }
  | { type: 'FETCH_ERROR'; error: string }

  | { type: 'SAVE_START'; tutorId: string }
  | { type: 'SAVE_SUCCESS'; tutor: TutorProfilePublic }
  | { type: 'UNSAVE_SUCCESS'; tutorId: string }
  | { type: 'MUTATE_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  tutors: [],
  error: null,
  mutatingId: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return { ...state, status: 'success', tutors: action.tutors, error: null };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error };

    case 'SAVE_START':
      return { ...state, mutatingId: action.tutorId };
    case 'SAVE_SUCCESS':
      // Most recent save first, mirroring the server's ordering.
      return {
        ...state,
        status: 'success',
        mutatingId: null,
        tutors: [action.tutor, ...state.tutors.filter((t) => t.id !== action.tutor.id)],
      };
    case 'UNSAVE_SUCCESS':
      return {
        ...state,
        mutatingId: null,
        tutors: state.tutors.filter((t) => t.id !== action.tutorId),
      };
    case 'MUTATE_ERROR':
      return { ...state, mutatingId: null, error: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useSavedTutors() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START' });
    try {
      const tutors = await getSavedTutors();
      if (mountedRef.current) dispatch({ type: 'FETCH_SUCCESS', tutors });
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load saved tutors.') });
      }
    }
  }, []);

  // First mount and every return to a student tab.
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // Saves a tutor; returns false (and surfaces the message) when the server
  // rejects the call, e.g. 409 ALREADY_SAVED.
  const save = useCallback(async (tutorId: string): Promise<boolean> => {
    dispatch({ type: 'SAVE_START', tutorId });
    try {
      const tutor = await saveTutor(tutorId);
      if (mountedRef.current) dispatch({ type: 'SAVE_SUCCESS', tutor });
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'MUTATE_ERROR', error: messageOf(err, 'Could not save this tutor.') });
      }
      return false;
    }
  }, []);

  const unsave = useCallback(async (tutorId: string): Promise<boolean> => {
    dispatch({ type: 'SAVE_START', tutorId });
    try {
      await unsaveTutor(tutorId);
      if (mountedRef.current) dispatch({ type: 'UNSAVE_SUCCESS', tutorId });
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'MUTATE_ERROR', error: messageOf(err, 'Could not remove this saved tutor.') });
      }
      return false;
    }
  }, []);

  // Toggle for the bookmark buttons; the screens own any confirmation.
  const toggle = useCallback(
    async (tutorId: string): Promise<boolean> => {
      return state.tutors.some((t) => t.id === tutorId) ? unsave(tutorId) : save(tutorId);
    },
    [state.tutors, save, unsave],
  );

  const isSaved = useCallback(
    (tutorId: string): boolean => state.tutors.some((t) => t.id === tutorId),
    [state.tutors],
  );

  return {
    ...state,
    refetch: () => void load(),
    save,
    unsave,
    toggle,
    isSaved,
  };
}
