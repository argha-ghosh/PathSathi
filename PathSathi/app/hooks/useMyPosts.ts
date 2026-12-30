// hooks/useMyPosts.ts
// State for the My Posts screen: my posts, creating a post, opening/closing
// a post, loading one post's applicants, and accepting/rejecting an applicant.
//
// Identity is never passed in: the server derives it from the JWT, and this
// hook simply calls the studentApi functions.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  createTuitionPost,
  deletePost,
  getMyPosts,
  getPostApplications,
  updateApplicationStatus,
  updatePostStatus,
} from '../services/studentApi';
import type {
  CreatePostPayload,
  StudentApplication,
  StudentPostStatus,
  StudentTuitionPost,
} from '../types/student';

interface State {
  status: 'loading' | 'success' | 'error';
  posts: StudentTuitionPost[];
  error: string | null;

  creating: boolean;
  createError: string | null;

  changingPostId: string | null;

  applicantsStatus: 'idle' | 'loading' | 'success' | 'error';
  applicants: StudentApplication[];
  applicantsPostId: string | null;
  applicantsError: string | null;

  decidingAppId: string | null;
}

type Action =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; posts: StudentTuitionPost[] }
  | { type: 'FETCH_ERROR'; error: string }

  | { type: 'CREATE_START' }
  | { type: 'CREATE_SUCCESS'; post: StudentTuitionPost }
  | { type: 'CREATE_ERROR'; error: string }

  | { type: 'POST_STATUS_START'; postId: string }
  | { type: 'POST_STATUS_SUCCESS'; post: StudentTuitionPost }

  | { type: 'APPLICANTS_START'; postId: string }
  | { type: 'APPLICANTS_SUCCESS'; postId: string; applicants: StudentApplication[] }
  | { type: 'APPLICANTS_ERROR'; error: string }
  | { type: 'APPLICANTS_CLOSE' }

  | { type: 'DECIDE_START'; appId: string }
  | { type: 'DECIDE_SUCCESS'; application: StudentApplication }
  | { type: 'DELETE_POST'; postId: string };

const initialState: State = {
  status: 'loading',
  posts: [],
  error: null,

  creating: false,
  createError: null,

  changingPostId: null,

  applicantsStatus: 'idle',
  applicants: [],
  applicantsPostId: null,
  applicantsError: null,

  decidingAppId: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      // Also ends a failed open/close or accept/reject, so its buttons work again.
      return {
        ...state,
        status: 'success',
        posts: action.posts,
        error: null,
        changingPostId: null,
        decidingAppId: null,
      };
    case 'FETCH_ERROR':
      return {
        ...state,
        status: 'error',
        error: action.error,
        changingPostId: null,
        decidingAppId: null,
      };

    case 'CREATE_START':
      return { ...state, creating: true, createError: null };
    case 'CREATE_SUCCESS':
      return {
        ...state,
        creating: false,
        status: 'success',
        // Newest first, exactly like the server's ordering.
        posts: [action.post, ...state.posts],
      };
    case 'CREATE_ERROR':
      return { ...state, creating: false, createError: action.error };

    case 'POST_STATUS_START':
      return { ...state, changingPostId: action.postId };
    case 'POST_STATUS_SUCCESS':
      return {
        ...state,
        changingPostId: null,
        posts: state.posts.map((p) => (p.id === action.post.id ? action.post : p)),
      };

    case 'APPLICANTS_START':
      return {
        ...state,
        applicantsStatus: 'loading',
        applicantsPostId: action.postId,
        applicants: [],
        applicantsError: null,
      };
    case 'APPLICANTS_SUCCESS':
      return {
        ...state,
        applicantsStatus: 'success',
        applicants: action.applicants,
        applicantsPostId: action.postId,
      };
    case 'APPLICANTS_ERROR':
      return { ...state, applicantsStatus: 'error', applicantsError: action.error };
    case 'APPLICANTS_CLOSE':
      return {
        ...state,
        applicantsStatus: 'idle',
        applicants: [],
        applicantsPostId: null,
        applicantsError: null,
      };

    case 'DECIDE_START':
      return { ...state, decidingAppId: action.appId };
    case 'DECIDE_SUCCESS':
      return {
        ...state,
        decidingAppId: null,
        applicants: state.applicants.map((a) => (a.id === action.application.id ? action.application : a)),
      };
    case 'DELETE_POST':
      return {
        ...state,
        posts: state.posts.filter((p) => p.id !== action.postId),
      };
    default:
      return state;
  }
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function useMyPosts() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START' });
    try {
      const posts = await getMyPosts();
      if (mountedRef.current) dispatch({ type: 'FETCH_SUCCESS', posts });
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'FETCH_ERROR', error: messageOf(err, 'Failed to load your posts.') });
      }
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // Returns the created post, or null when the server rejected the payload.
  const create = useCallback(async (payload: CreatePostPayload): Promise<StudentTuitionPost | null> => {
    dispatch({ type: 'CREATE_START' });
    try {
      const post = await createTuitionPost(payload);
      if (mountedRef.current) dispatch({ type: 'CREATE_SUCCESS', post });
      return post;
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'CREATE_ERROR', error: messageOf(err, 'Could not create the post.') });
      }
      return null;
    }
  }, []);

  // Open/close a post. Errors surface through a silent refresh, since the
  // common cause (409 already in that status) is visible in the list itself.
  const setPostStatus = useCallback(async (postId: string, status: StudentPostStatus): Promise<boolean> => {
    dispatch({ type: 'POST_STATUS_START', postId });
    try {
      const post = await updatePostStatus(postId, status);
      if (mountedRef.current) dispatch({ type: 'POST_STATUS_SUCCESS', post });
      return true;
    } catch {
      if (mountedRef.current) void load();
      return false;
    }
  }, [load]);

  const loadApplicants = useCallback(async (postId: string) => {
    dispatch({ type: 'APPLICANTS_START', postId });
    try {
      const applicants = await getPostApplications(postId);
      if (mountedRef.current) dispatch({ type: 'APPLICANTS_SUCCESS', postId, applicants });
    } catch (err) {
      if (mountedRef.current) {
        dispatch({ type: 'APPLICANTS_ERROR', error: messageOf(err, 'Failed to load applicants.') });
      }
    }
  }, []);

  const closeApplicants = useCallback(() => dispatch({ type: 'APPLICANTS_CLOSE' }), []);

  // Accept/reject one applicant. Accepting changes the post too (it closes),
  // so on success we refresh both the applicants and the post list.
  const decideApplication = useCallback(async (
    appId: string,
    status: 'accepted' | 'rejected',
  ): Promise<boolean> => {
    dispatch({ type: 'DECIDE_START', appId });
    try {
      const application = await updateApplicationStatus(appId, status);
      if (mountedRef.current) dispatch({ type: 'DECIDE_SUCCESS', application });
      if (status === 'accepted') void load();
      return true;
    } catch (err) {
      // e.g. 409: the application is no longer pending — reload to show truth.
      if (mountedRef.current) void load();
      return false;
    }
  }, [load]);

  const remove = useCallback(async (postId: string): Promise<boolean> => {
    try {
      await deletePost(postId);
      if (mountedRef.current) dispatch({ type: 'DELETE_POST', postId });
      return true;
    } catch {
      if (mountedRef.current) void load();
      return false;
    }
  }, [load]);

  return {
    ...state,
    refetch: () => void load(),
    clearCreateError: () => dispatch({ type: 'CREATE_ERROR', error: '' }),
    create,
    setPostStatus,
    loadApplicants,
    closeApplicants,
    decideApplication,
    remove,
  };
}
