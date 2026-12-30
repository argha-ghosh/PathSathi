// context/escalationCount.tsx
// How many escalations are still open. Shown as a badge on the admin's
// Escalations tab. The number is counted from GET /api/admin/escalations.

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type PropsWithChildren,
} from 'react';
import { apiClient } from '../services/api';

interface EscalationCount {
  openCount: number;
  refreshCount: () => void;
}

const EscalationCountContext = createContext<EscalationCount | null>(null);

export function EscalationCountProvider({ children }: PropsWithChildren) {
  const [openCount, setOpenCount] = useState(0);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const refreshCount = useCallback(() => {
    apiClient
      .get<unknown[]>('/api/admin/escalations', { params: { status: 'open' } })
      .then(({ data }) => { if (mountedRef.current) setOpenCount(data.length); })
      // The badge is only a hint: keep the old number, the screen shows errors.
      .catch(() => {});
  }, []);

  const value = useMemo(() => ({ openCount, refreshCount }), [openCount, refreshCount]);
  return (
    <EscalationCountContext.Provider value={value}>{children}</EscalationCountContext.Provider>
  );
}

export function useEscalationCount(): EscalationCount {
  const context = useContext(EscalationCountContext);
  if (!context) throw new Error('EscalationCountProvider is missing.');
  return context;
}
