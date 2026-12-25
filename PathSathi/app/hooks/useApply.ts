import { useCallback, useRef, useState } from 'react';
import { applyToPost, getMyApplications } from '../services/tutorApi';
import type { Application } from '../types/tutor';

interface UseApplyReturn {
  existingApplication: Application | null;
  applying: boolean;
  applyError: string | null;
  apply: (postId: string, message: string) => Promise<boolean>;
  setExistingApplication: (app: Application | null) => void;
}

export function useApply(): UseApplyReturn {
  const [existingApplication, setExistingApplication] = useState<Application | null>(null);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const mountedRef = useRef(true);

  const apply = useCallback(
    async (postId: string, message: string): Promise<boolean> => {
      setApplying(true);
      setApplyError(null);
      try {
        const newApp = await applyToPost(postId, message);
        if (mountedRef.current) {
          setExistingApplication(newApp);
        }
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setApplyError(
            err instanceof Error ? err.message : 'Failed to submit application.',
          );
        }
        return false;
      } finally {
        if (mountedRef.current) setApplying(false);
      }
    },
    [],
  );

  return { existingApplication, applying, applyError, apply, setExistingApplication };
}

export async function findExistingApplication(
  postId: string,
): Promise<Application | null> {
  const apps = await getMyApplications();
  return apps.find((a) => a.postId === postId && a.status !== 'withdrawn') ?? null;
}
