import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useReducer,
    useRef,
    useState,
} from 'react';
import type { AuthUser } from '../services/authApi';
import type { TutorProfile } from '../types/tutor';

// Real API
import { ApiError, apiClient, clearAuthToken, IS_REAL_API, setAuthToken, wakeServer } from '../services/api';

// Mock fallbacks (used only when IS_REAL_API === false)
import { setCurrentUserId } from '../mocks/authStore';
import {
    login as mockLogin,
    logout as mockLogout,
    registerStudent as mockRegisterStudent,
    registerTutor as mockRegisterTutor
} from '../services/authApi';
import { getMyProfile, updateMyProfile } from '../services/tutorApi';

// ── Storage keys ──────────────────────────────────────────────────
const SESSION_KEY = '@pathsathi_user';
const TOKEN_KEY   = '@pathsathi_token';

// ── Types ─────────────────────────────────────────────────────────

interface AuthContextValue {
  user: AuthUser | null;
  authLoading: boolean;

  login: (email: string, password: string, role: 'tutor' | 'student' | 'admin' | 'moderator') => Promise<void>;
  registerTutor: (name: string, email: string, password: string) => Promise<void>;
  registerStudent: (name: string, email: string, password: string, phone: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;

  // Tutor profile (only populated when role === 'tutor')
  profile: TutorProfile | null;
  profileLoading: boolean;
  profileError: string | null;
  refetchProfile: () => Promise<void>;
  saveProfile: (data: Omit<TutorProfile, 'id' | 'verification'>) => Promise<boolean>;
  saving: boolean;
  saveError: string | null;
}

// ── Auth state reducer ────────────────────────────────────────────

type AuthState = {
  user: AuthUser | null;
  authLoading: boolean;
};

type AuthAction =
  | { type: 'RESTORE'; user: AuthUser | null }
  | { type: 'SET_USER'; user: AuthUser }
  | { type: 'CLEAR_USER' }
  | { type: 'SET_LOADING'; loading: boolean };

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'RESTORE':     return { user: action.user, authLoading: false };
    case 'SET_USER':    return { ...state, user: action.user, authLoading: false };
    case 'CLEAR_USER':  return { user: null, authLoading: false };
    case 'SET_LOADING': return { ...state, authLoading: action.loading };
    default:            return state;
  }
}

// ── Context ───────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

// ── Provider ──────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [{ user, authLoading }, dispatch] = useReducer(authReducer, {
    user: null,
    authLoading: true,
  });

  const [profile, setProfile]             = useState<TutorProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError]   = useState<string | null>(null);
  const [saving, setSaving]               = useState(false);
  const [saveError, setSaveError]         = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // ── Restore session on mount ──────────────────────────────────
  useEffect(() => {
    wakeServer();
    async function restoreSession() {
      try {
        const [storedUser, storedToken] = await Promise.all([
          AsyncStorage.getItem(SESSION_KEY),
          AsyncStorage.getItem(TOKEN_KEY),
        ]);

        if (storedUser) {
          const restored: AuthUser = JSON.parse(storedUser);

          if (IS_REAL_API && storedToken) {
            // Re-attach the JWT so API calls work immediately
            setAuthToken(storedToken);

            // Verify the token is still valid by calling /me
            try {
              // Short wait: if the server is still waking up, open the app anyway.
              const { data } = await apiClient.get('/api/auth/me', { timeout: 15_000 });
              const freshUser: AuthUser = {
                id:    data.id,
                email: data.email,
                name:  data.name,
                role:  data.role,
                phone: data.phone,
                photo: data.photo ?? null,
              };
              if (mountedRef.current) dispatch({ type: 'RESTORE', user: freshUser });
              return;
            } catch (err) {
              // Server unreachable or failing: the token may still be good, so
              // stay signed in. Each screen shows its own error with Retry.
              const refused = err instanceof ApiError && [401, 403, 404].includes(err.status);
              if (!refused) {
                if (mountedRef.current) dispatch({ type: 'RESTORE', user: restored });
                return;
              }
              // Token expired or user banned — force log-out
              clearAuthToken();
              await AsyncStorage.multiRemove([SESSION_KEY, TOKEN_KEY]);
              if (mountedRef.current) dispatch({ type: 'RESTORE', user: null });
              return;
            }
          }

          // Mock mode — restore from storage directly
          setCurrentUserId(restored.id);
          if (mountedRef.current) dispatch({ type: 'RESTORE', user: restored });
        } else {
          if (mountedRef.current) dispatch({ type: 'RESTORE', user: null });
        }
      } catch {
        await AsyncStorage.multiRemove([SESSION_KEY, TOKEN_KEY]);
        if (mountedRef.current) dispatch({ type: 'RESTORE', user: null });
      }
    }
    void restoreSession();
  }, []);

  // ── Persist user on change ────────────────────────────────────
  useEffect(() => {
    if (authLoading) return; // not restored yet: do not erase the saved user
    if (user) {
      void AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      void AsyncStorage.removeItem(SESSION_KEY);
    }
  }, [user, authLoading]);

  // ── Load tutor profile ────────────────────────────────────────
  const fetchProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const p = await getMyProfile();
      if (mountedRef.current) setProfile(p);
    } catch (err) {
      if (mountedRef.current) {
        setProfileError(err instanceof Error ? err.message : 'Failed to load profile.');
      }
    } finally {
      if (mountedRef.current) setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'tutor') {
      void fetchProfile();
    } else {
      setProfile(null);
      setProfileError(null);
    }
  }, [user, fetchProfile]);

  // ── Auth actions ──────────────────────────────────────────────

  const login = useCallback(async (
    email: string,
    password: string,
    role: 'tutor' | 'student' | 'admin' | 'moderator',
  ) => {
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      if (IS_REAL_API) {
        const { data } = await apiClient.post('/api/auth/login', { email, password });
        const authUser: AuthUser = data.user;
        setAuthToken(data.token);
        await AsyncStorage.setItem(TOKEN_KEY, data.token);
        if (mountedRef.current) dispatch({ type: 'SET_USER', user: authUser });
      } else {
        const authUser = await mockLogin(email, password, role);
        if (mountedRef.current) dispatch({ type: 'SET_USER', user: authUser });
      }
    } catch (err) {
      dispatch({ type: 'SET_LOADING', loading: false });
      throw err;
    }
  }, []);

  const registerTutor = useCallback(async (
    name: string,
    email: string,
    password: string,
  ) => {
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      if (IS_REAL_API) {
        const { data } = await apiClient.post('/api/auth/register', {
          name, email, password, role: 'tutor',
        });
        const authUser: AuthUser = data.user;
        setAuthToken(data.token);
        await AsyncStorage.setItem(TOKEN_KEY, data.token);
        if (mountedRef.current) dispatch({ type: 'SET_USER', user: authUser });
      } else {
        const authUser = await mockRegisterTutor(name, email, password);
        if (mountedRef.current) dispatch({ type: 'SET_USER', user: authUser });
      }
    } catch (err) {
      dispatch({ type: 'SET_LOADING', loading: false });
      throw err;
    }
  }, []);

  const registerStudent = useCallback(async (
    name: string,
    email: string,
    password: string,
    phone: string,
  ) => {
    dispatch({ type: 'SET_LOADING', loading: true });
    try {
      if (IS_REAL_API) {
        const { data } = await apiClient.post('/api/auth/register', {
          name, email, password, phone, role: 'student',
        });
        const authUser: AuthUser = data.user;
        setAuthToken(data.token);
        await AsyncStorage.setItem(TOKEN_KEY, data.token);
        if (mountedRef.current) dispatch({ type: 'SET_USER', user: authUser });
      } else {
        const authUser = await mockRegisterStudent(name, email, password, phone);
        if (mountedRef.current) dispatch({ type: 'SET_USER', user: authUser });
      }
    } catch (err) {
      dispatch({ type: 'SET_LOADING', loading: false });
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    if (IS_REAL_API) {
      clearAuthToken();
      await AsyncStorage.multiRemove([SESSION_KEY, TOKEN_KEY]);
    } else {
      await mockLogout();
    }
    if (mountedRef.current) {
      dispatch({ type: 'CLEAR_USER' });
      setProfile(null);
    }
  }, []);

  // ── Refresh user from server ──────────────────────────────────
  const refreshUser = useCallback(async () => {
    if (!IS_REAL_API) return;
    try {
      const { data } = await apiClient.get('/api/auth/me');
      const freshUser: AuthUser = {
        id:    data.id,
        email: data.email,
        name:  data.name,
        role:  data.role,
        phone: data.phone ?? undefined,
        photo: data.photo ?? null,
      };
      if (mountedRef.current) dispatch({ type: 'SET_USER', user: freshUser });
    } catch { /* silent — user will see stale name until next login */ }
  }, []);

  // ── Tutor profile actions ─────────────────────────────────────

  const saveProfile = useCallback(async (
    data: Omit<TutorProfile, 'id' | 'verification'>,
  ): Promise<boolean> => {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateMyProfile(data);
      if (mountedRef.current) {
        setProfile(updated);
        // Keep the stored user name in sync if the tutor renamed themselves
        if (user) {
          dispatch({ type: 'SET_USER', user: { ...user, name: updated.name } });
        }
      }
      return true;
    } catch (err) {
      if (mountedRef.current) {
        setSaveError(err instanceof Error ? err.message : 'Failed to save profile.');
      }
      return false;
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }, [user]);

  const value: AuthContextValue = {
    user,
    authLoading,
    login,
    registerTutor,
    registerStudent,
    logout,
    refreshUser,
    profile,
    profileLoading,
    profileError,
    refetchProfile: fetchProfile,
    saveProfile,
    saving,
    saveError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
