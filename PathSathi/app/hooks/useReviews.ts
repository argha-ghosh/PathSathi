// hooks/useReviews.ts
// State for the reviews section on the Tutor Detail screen.
//
// Loads reviews and the can-review flag together on first mount.
// On a successful submit the new review is prepended to the list and the
// tutor's running average is updated locally — no full reload needed.

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { canReviewTutor, getTutorReviews, submitReview } from '../services/studentApi';
import type { Review } from '../types/student';

interface State {
  status: 'loading' | 'success' | 'error';
  reviews: Review[];
  error: string | null;
  // running average kept in sync locally after a submit
  rating: number;
  reviewCount: number;
  // permission flag — true once we confirm the student may review
  canReview: boolean;
  // form state
  submitting: boolean;
  submitError: string | null;
  submitted: boolean; // true after a successful submit (hides the form)
}

type Action =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; reviews: Review[]; canReview: boolean; rating: number; reviewCount: number }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'SUBMIT_START' }
  | { type: 'SUBMIT_SUCCESS'; review: Review; rating: number; reviewCount: number }
  | { type: 'SUBMIT_ERROR'; error: string }
  | { type: 'CLEAR_SUBMIT_ERROR' };

const initialState: State = {
  status: 'loading',
  reviews: [],
  error: null,
  rating: 0,
  reviewCount: 0,
  canReview: false,
  submitting: false,
  submitError: null,
  submitted: false,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        status: 'success',
        reviews: action.reviews,
        canReview: action.canReview,
        rating: action.rating,
        reviewCount: action.reviewCount,
        error: null,
      };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.error };
    case 'SUBMIT_START':
      return { ...state, submitting: true, submitError: null };
    case 'SUBMIT_SUCCESS':
      return {
        ...state,
        submitting: false,
        submitted: true,
        canReview: false,
        reviews: [action.review, ...state.reviews],
        rating: action.rating,
        reviewCount: action.reviewCount,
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

export function useReviews(tutorId: string, tutorRating: number, tutorReviewCount: number) {
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    rating: tutorRating,
    reviewCount: tutorReviewCount,
  });

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START' });
    try {
      // Both calls run in parallel — reviews list + can-review flag.
      const [reviews, canReviewRes] = await Promise.all([
        getTutorReviews(tutorId),
        canReviewTutor(tutorId),
      ]);
      if (!mountedRef.current) return;

      // Recompute average from the fetched list so the display is consistent.
      const count = reviews.length;
      const avg = count > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10
        : 0;

      dispatch({
        type: 'FETCH_SUCCESS',
        reviews,
        canReview: canReviewRes.allowed,
        rating: avg,
        reviewCount: count,
      });
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load reviews.') });
      }
    }
  }, [tutorId]);

  useEffect(() => { void load(); }, [load]);

  const submit = useCallback(async (rating: number, comment: string): Promise<boolean> => {
    dispatch({ type: 'SUBMIT_START' });
    try {
      const res = await submitReview(tutorId, rating, comment);
      if (mountedRef.current) {
        dispatch({
          type: 'SUBMIT_SUCCESS',
          review: res.review,
          rating: res.rating,
          reviewCount: res.reviewCount,
        });
      }
      return true;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'SUBMIT_ERROR', error: messageOf(err, 'Failed to submit review.') });
      }
      return false;
    }
  }, [tutorId]);

  return {
    ...state,
    refetch: () => void load(),
    submit,
    clearSubmitError: () => dispatch({ type: 'CLEAR_SUBMIT_ERROR' }),
  };
}
