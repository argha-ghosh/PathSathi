// services/moderationApi.ts
// Real API calls for the Moderator module.
// Every function uses apiClient and ApiError from services/api.ts.
// No mock data and no mock fallback.

import type {
  DashboardStats,
  ModerationHistoryPage,
  ModerationReport,
  PendingTutor,
  ReportAction,
  ReportDecisionResponse,
  ReportFilters,
} from '../types/moderation';
import { ApiError, apiClient, IS_REAL_API } from './api';

// Stops requests from going to an empty base URL and explains why clearly.
function requireApiUrl(): void {
  if (!IS_REAL_API) {
    throw new ApiError(
      'CONFIG_ERROR',
      'EXPO_PUBLIC_API_URL is not set. Add it to app/.env and restart Expo with "npx expo start -c".',
      0,
    );
  }
}

// GET /api/moderation/dashboard
export async function getDashboardStats(): Promise<DashboardStats> {
  requireApiUrl();
  const { data } = await apiClient.get<DashboardStats>('/api/moderation/dashboard');
  return data;
}

// GET /api/moderation/tutors/pending
export async function getPendingTutors(): Promise<PendingTutor[]> {
  requireApiUrl();
  const { data } = await apiClient.get<PendingTutor[]>('/api/moderation/tutors/pending');
  return data;
}

// PATCH /api/moderation/tutors/:id/verification
// :id is the tutor's user id. Only pending tutors can be decided (409 otherwise).
export async function decideTutorVerification(
  userId: string,
  decision: 'approved' | 'rejected',
  reason?: string,
): Promise<PendingTutor> {
  requireApiUrl();
  const payload: { decision: 'approved' | 'rejected'; reason?: string } = { decision };
  if (reason && reason.trim()) {
    payload.reason = reason.trim();
  }
  const { data } = await apiClient.patch<PendingTutor>(
    `/api/moderation/tutors/${userId}/verification`,
    payload,
  );
  return data;
}

// GET /api/moderation/reports?status=&targetType=
export async function getReports(filters?: ReportFilters): Promise<ModerationReport[]> {
  requireApiUrl();
  const params: Record<string, string> = {};
  if (filters?.status) params.status = filters.status;
  if (filters?.targetType) params.targetType = filters.targetType;
  const { data } = await apiClient.get<ModerationReport[]>('/api/moderation/reports', { params });
  return data;
}

// PATCH /api/moderation/reports/:id
// action: 'dismiss' | 'remove' | 'warn' | 'escalate'
export async function decideReport(
  reportId: string,
  action: ReportAction,
  note?: string,
): Promise<ReportDecisionResponse> {
  requireApiUrl();
  const payload: { action: ReportAction; note?: string } = { action };
  if (note && note.trim()) {
    payload.note = note.trim();
  }
  const { data } = await apiClient.patch<ReportDecisionResponse>(
    `/api/moderation/reports/${reportId}`,
    payload,
  );
  return data;
}

// GET /api/moderation/history?page=&limit=
export async function getModerationHistory(
  page = 1,
  limit = 15,
): Promise<ModerationHistoryPage> {
  requireApiUrl();
  const { data } = await apiClient.get<ModerationHistoryPage>('/api/moderation/history', {
    params: { page, limit },
  });
  return data;
}
