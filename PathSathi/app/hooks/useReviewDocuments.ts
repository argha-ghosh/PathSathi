// hooks/useReviewDocuments.ts
// State for the document review queue and the review screen (useReducer).
// Both screens load the queue themselves, so the file links are always fresh
// (the server's links stop working after 15 minutes).

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { decideDocument, getPendingDocuments } from '../services/moderationApi';
import type { DocumentDecisionResponse, ReviewDocType, ReviewDocument } from '../types/moderation';

interface State {
  status: 'loading' | 'success' | 'error';
  documents: ReviewDocument[];
  error: string | null;
  refreshing: boolean;
  deciding: boolean;
  decideError: string | null;
  result: DocumentDecisionResponse | null; // set after a successful decision
}

type Action =
  | { type: 'FETCH_START'; silent: boolean }
  | { type: 'FETCH_SUCCESS'; documents: ReviewDocument[] }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'DECIDE_START' }
  | { type: 'DECIDE_SUCCESS'; result: DocumentDecisionResponse }
  | { type: 'DECIDE_ERROR'; error: string };

const initialState: State = {
  status: 'loading',
  documents: [],
  error: null,
  refreshing: false,
  deciding: false,
  decideError: null,
  result: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return action.silent
        ? { ...state, refreshing: true }
        : { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return {
        ...state, status: 'success', documents: action.documents, error: null, refreshing: false,
      };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error, refreshing: false };
    case 'DECIDE_START':
      return { ...state, deciding: true, decideError: null };
    case 'DECIDE_SUCCESS':
      // The document is no longer pending, so it leaves the queue.
      return {
        ...state,
        deciding: false,
        result: action.result,
        documents: state.documents.filter((d) => d.id !== action.result.document.id),
      };
    case 'DECIDE_ERROR':
      return { ...state, deciding: false, decideError: action.error };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

/** @param docType  Only this type, or null for every type. */
export function useReviewDocuments(docType: ReviewDocType | null = null) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  const loadedOnceRef = useRef(false);
  const requestRef = useRef(0);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    // If the filter changes quickly, only the newest request may update the list.
    const requestId = ++requestRef.current;
    const isCurrent = () => mountedRef.current && requestId === requestRef.current;

    dispatch({ type: 'FETCH_START', silent: loadedOnceRef.current });
    try {
      const documents = await getPendingDocuments(docType);
      if (isCurrent()) {
        loadedOnceRef.current = true;
        dispatch({ type: 'FETCH_SUCCESS', documents });
      }
    } catch (err) {
      if (isCurrent()) {
        loadedOnceRef.current = false;
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load documents.') });
      }
    }
  }, [docType]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const decide = useCallback(async (
    documentId: string,
    decision: 'approved' | 'rejected',
    comment?: string,
  ) => {
    dispatch({ type: 'DECIDE_START' });
    try {
      const result = await decideDocument(documentId, decision, comment);
      if (mountedRef.current) dispatch({ type: 'DECIDE_SUCCESS', result });
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'DECIDE_ERROR', error: messageOf(err, 'Could not save the decision.') });
      }
    }
  }, []);

  return { ...state, refetch: () => void load(), decide };
}
