// hooks/useApply.ts
// Apply / withdraw flow for the post detail screen.
//
// existingApplication — my application for this post, or null if I have none.
// refreshExisting()   — asks the server again (called on every screen focus).
// apply()             — POST /api/posts/:id/applications; on success the screen
//                       switches from the Apply form to my application status.
// withdraw()          — DELETE /api/applications/:id (204); on success
//                       existingApplication becomes null so I can apply again.
//
// Errors are the server's own messages (e.g. 409 "You have already applied
// to this post.", 400 "Message must be at least 20 characters.").

import { useCallback, useEffect, useRef, useState } from 'react';
import {
    applyToPost,
    getMyApplications,
    withdrawApplication,
} from '../services/tutorApi';
import type { Application } from '../types/tutor';

interface UseApplyReturn {
  existingApplication: Application | null;
  checkingExisting: boolean;
  refreshExisting: () => Promise<void>;
  applying: boolean;
  applyError: string | null;
  apply: (message: string) => Promise<boolean>;
  withdrawing: boolean;
  withdrawError: string | null;
  withdraw: () => Promise<boolean>;
}

export function useApply(postId: string): UseApplyReturn {
  const [existingApplication, setExistingApplication] = useState<Application | null>(null);
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [applying,       setApplying]       = useState(false);
  const [applyError,     setApplyError]     = useState<string | null>(null);
  const [withdrawing,    setWithdrawing]    = useState(false);
  const [withdrawError,  setWithdrawError]  = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // The server has no "my application for post X" route, so we look it up
  // in GET /api/applications/mine.
  const refreshExisting = useCallback(async () => {
    try {
      const apps = await getMyApplications();
      if (mountedRef.current) {
        setExistingApplication(apps.find((a) => a.postId === postId) ?? null);
      }
    } catch {
      // Keep what we last knew. If I really did apply, the server will
      // answer Apply with a 409 and we show that message.
    } finally {
      if (mountedRef.current) setCheckingExisting(false);
    }
  }, [postId]);

  const apply = useCallback(async (message: string): Promise<boolean> => {
    setApplying(true);
    setApplyError(null);
    setWithdrawError(null);
    try {
      const newApp = await applyToPost(postId, message);
      if (mountedRef.current) setExistingApplication(newApp);
      return true;
    } catch (err) {
      if (mountedRef.current) {
        setApplyError(err instanceof Error ? err.message : 'Failed to submit application.');
      }
      return false;
    } finally {
      if (mountedRef.current) setApplying(false);
    }
  }, [postId]);

  const withdraw = useCallback(async (): Promise<boolean> => {
    if (!existingApplication) return false;
    setWithdrawing(true);
    setWithdrawError(null);
    try {
      await withdrawApplication(existingApplication.id); // 204, no body
      if (mountedRef.current) {
        setExistingApplication(null);
        setApplyError(null);
      }
      return true;
    } catch (err) {
      if (mountedRef.current) {
        setWithdrawError(err instanceof Error ? err.message : 'Failed to withdraw application.');
        // e.g. 409: it was accepted/rejected meanwhile — show the new status.
        void refreshExisting();
      }
      return false;
    } finally {
      if (mountedRef.current) setWithdrawing(false);
    }
  }, [existingApplication, refreshExisting]);

  return {
    existingApplication,
    checkingExisting,
    refreshExisting,
    applying,
    applyError,
    apply,
    withdrawing,
    withdrawError,
    withdraw,
  };
}
