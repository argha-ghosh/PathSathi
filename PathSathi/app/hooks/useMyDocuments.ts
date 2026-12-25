// hooks/useMyDocuments.ts
// State for the Verification Documents screen, managed with useReducer.
//
// One reducer holds:
//   - the list:   status 'loading' | 'success' | 'error', documents, error
//   - refreshing: pull-to-refresh / focus refresh running (list stays visible)
//   - uploading:  an upload is running (Upload button disabled)
//   - deletingId: which document is being deleted
//
// Every change goes through dispatch({ type: ... }), so each state change
// has a name and is easy to follow in the reducer below.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { deleteDocument, getMyDocuments, uploadDocument } from '../services/tutorApi';
import type { DocType, PickedFile, TutorDocument } from '../types/tutor';

// Server links last 15 minutes; refresh a little before that.
const LINK_MAX_AGE_MS = 12 * 60 * 1000;

interface State {
  status: 'loading' | 'success' | 'error';
  documents: TutorDocument[];
  error: string | null;
  refreshing: boolean;
  fetchedAt: number;          // when the fileUrl links were created
  uploading: boolean;
  uploadError: string | null;
  deletingId: string | null;
  deleteError: string | null;
}

type Action =
  | { type: 'FETCH_START'; silent: boolean }
  | { type: 'FETCH_SUCCESS'; documents: TutorDocument[] }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'UPLOAD_START' }
  | { type: 'UPLOAD_SUCCESS'; document: TutorDocument }
  | { type: 'UPLOAD_ERROR'; error: string }
  | { type: 'CLEAR_UPLOAD_ERROR' }
  | { type: 'DELETE_START'; id: string }
  | { type: 'DELETE_SUCCESS'; id: string }
  | { type: 'DELETE_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  documents: [],
  error: null,
  refreshing: false,
  fetchedAt: 0,
  uploading: false,
  uploadError: null,
  deletingId: null,
  deleteError: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      // silent = we already have a list; keep showing it while refreshing.
      return action.silent
        ? { ...state, refreshing: true }
        : { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        status: 'success',
        documents: action.documents,
        error: null,
        refreshing: false,
        fetchedAt: Date.now(),
      };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error, refreshing: false };
    case 'UPLOAD_START':
      return { ...state, uploading: true, uploadError: null };
    case 'UPLOAD_SUCCESS':
      // Newest first, so the new document goes to the top.
      return {
        ...state,
        uploading: false,
        status: 'success',
        documents: [action.document, ...state.documents],
      };
    case 'UPLOAD_ERROR':
      return { ...state, uploading: false, uploadError: action.error };
    case 'CLEAR_UPLOAD_ERROR':
      return { ...state, uploadError: null };
    case 'DELETE_START':
      return { ...state, deletingId: action.id, deleteError: null };
    case 'DELETE_SUCCESS':
      // The server returns 204 with no body, so we remove it ourselves.
      return {
        ...state,
        deletingId: null,
        documents: state.documents.filter((d) => d.id !== action.id),
      };
    case 'DELETE_ERROR':
      return { ...state, deletingId: null, deleteError: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useMyDocuments() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Returns the fresh list (or null on failure) so callers can use new links.
  const load = useCallback(async (): Promise<TutorDocument[] | null> => {
    dispatch({ type: 'FETCH_START', silent: loadedOnceRef.current });
    try {
      const documents = await getMyDocuments();
      if (mountedRef.current) {
        loadedOnceRef.current = true;
        dispatch({ type: 'FETCH_SUCCESS', documents });
      }
      return documents;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load documents.') });
      }
      return null;
    }
  }, []);

  // First open, and every time the screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const upload = useCallback(async (file: PickedFile, docType: DocType): Promise<boolean> => {
    dispatch({ type: 'UPLOAD_START' });
    try {
      const document = await uploadDocument(file, docType);
      if (mountedRef.current) dispatch({ type: 'UPLOAD_SUCCESS', document });
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'UPLOAD_ERROR', error: messageOf(err, 'Upload failed.') });
      }
      return false;
    }
  }, []);

  const remove = useCallback(async (id: string): Promise<boolean> => {
    dispatch({ type: 'DELETE_START', id });
    try {
      await deleteDocument(id);
      if (mountedRef.current) dispatch({ type: 'DELETE_SUCCESS', id });
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'DELETE_ERROR', error: messageOf(err, 'Could not delete the document.') });
        // e.g. 409: a moderator reviewed it meanwhile — show the new status.
        void load();
      }
      return false;
    }
  }, [load]);

  /**
   * Returns a working fileUrl for a document. Links expire after 15 minutes,
   * so if ours are old we fetch the list again and use the new link.
   */
  const getFreshFileUrl = useCallback(async (id: string): Promise<string | null> => {
    const isFresh = Date.now() - state.fetchedAt < LINK_MAX_AGE_MS;
    if (isFresh) {
      return state.documents.find((d) => d.id === id)?.fileUrl ?? null;
    }
    const documents = await load();
    return documents?.find((d) => d.id === id)?.fileUrl ?? null;
  }, [state.fetchedAt, state.documents, load]);

  return {
    ...state,
    refetch: () => void load(),
    upload,
    clearUploadError: () => dispatch({ type: 'CLEAR_UPLOAD_ERROR' }),
    remove,
    getFreshFileUrl,
  };
}
