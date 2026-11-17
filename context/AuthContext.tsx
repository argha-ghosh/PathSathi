// context/AuthContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { StudentUser } from '../types';
import {
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  updateProfile as apiUpdateProfile,
} from '../services/authApi';

interface AuthContextValue {
  user: StudentUser | null;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (data: { name: string; phone: string }) => Promise<void>;
  // phone is stored in mock but not in StudentUser type — expose it separately
  phone: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    try {
      const u = await apiLogin(email, password);
      if (mountedRef.current) {
        setUser(u);
        // fetch phone from store after login
        const { findStudentByEmail } = await import('../mocks/authStore');
        const stored = findStudentByEmail(email);
        setPhone(stored?.phone ?? null);
      }
    } finally {
      if (mountedRef.current) setAuthLoading(false);
    }
  }, []);

  const register = useCallback(async (
    name: string, email: string, password: string, ph: string,
  ) => {
    setAuthLoading(true);
    try {
      const u = await apiRegister(name, email, password, ph);
      if (mountedRef.current) {
        setUser(u);
        setPhone(ph);
      }
    } finally {
      if (mountedRef.current) setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    if (mountedRef.current) {
      setUser(null);
      setPhone(null);
    }
  }, []);

  const updateUser = useCallback(async (data: { name: string; phone: string }) => {
    if (!user) return;
    const updated = await apiUpdateProfile(user.id, data);
    if (mountedRef.current) {
      setUser(updated);
      setPhone(data.phone);
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user, authLoading, login, register, logout, updateUser, phone,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
