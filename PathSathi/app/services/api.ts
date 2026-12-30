// services/api.ts
// Shared Axios instance for all real API calls.
//
// When EXPO_PUBLIC_API_URL is set (non-empty), every request goes to the real server.
// When it is not set, the app falls through to mock data — existing screens
// continue working unchanged.
//
// Token management:
//   - apiClient.defaults.headers.common['Authorization'] is set by AuthContext
//     right after login/register and cleared on logout.
//   - A response interceptor translates HTTP errors into friendly messages.

import axios, { AxiosError } from 'axios';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export const IS_REAL_API = API_BASE_URL.length > 0;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // The free online server sleeps when nobody uses it and needs about a minute
  // to wake up, so wait longer than that before showing an error.
  timeout: 75_000,
  headers: {
    'Content-Type': 'application/json',
    // Free ngrok addresses show browsers a warning page instead of our API.
    // This header skips it (needed by the desktop web build in the demo).
    'ngrok-skip-browser-warning': 'true',
  },
});

// ── Wake the server ───────────────────────────────────────────────
// Called once when the app opens, so the server is waking up while the user is
// still typing their email and password. The answer is not needed.
export function wakeServer(): void {
  if (IS_REAL_API) apiClient.get('/api/health').catch(() => {});
}

// ── Token helpers ─────────────────────────────────────────────────

export function setAuthToken(token: string): void {
  apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

export function clearAuthToken(): void {
  delete apiClient.defaults.headers.common['Authorization'];
}

// ── Response interceptor — friendly errors ────────────────────────

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string; message?: string }>) => {
    if (!error.response) {
      // Network / timeout
      return Promise.reject(
        new ApiError(
          'NETWORK_ERROR',
          'Cannot reach the server. Check your internet connection and try again.',
          0,
        ),
      );
    }

    const { status, data } = error.response;
    const code    = data?.error   ?? 'SERVER_ERROR';
    const message = data?.message ?? 'Something went wrong. Please try again.';

    return Promise.reject(new ApiError(code, message, status));
  },
);

// ── ApiError ─────────────────────────────────────────────────────

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
