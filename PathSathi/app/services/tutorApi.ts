// services/tutorApi.ts
// Real API calls for the Tutor module.
// Every function uses apiClient (Axios) from services/api.ts.
//
// EXPO_PUBLIC_API_URL must be set in app/.env. If it is missing, every
// function throws a clear CONFIG_ERROR (see requireApiUrl) and the screens
// show it in their error + Retry state. There is no fake data.
//
// Server errors arrive as ApiError (from api.ts), whose .message is the
// server's own "message" field, e.g. "You have already applied to this post."

import type {
    Application,
    Category,
    PostFilters,
    TuitionPost,
    TutorProfile,
} from '../types/tutor';
import { ApiError, apiClient, IS_REAL_API } from './api';

// Stops a request from going to an empty base URL and explains why.
function requireApiUrl(): void {
  if (!IS_REAL_API) {
    throw new ApiError(
      'CONFIG_ERROR',
      'EXPO_PUBLIC_API_URL is not set. Add it to app/.env and restart Expo with "npx expo start -c".',
      0,
    );
  }
}

// ── Profile ───────────────────────────────────────────────────────────────

// GET /api/tutors/me/profile
export async function getMyProfile(): Promise<TutorProfile> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorProfile>('/api/tutors/me/profile');
  return data;
}

// PUT /api/tutors/me/profile
export async function updateMyProfile(
  profile: Omit<TutorProfile, 'id' | 'verification'>,
): Promise<TutorProfile> {
  requireApiUrl();
  const { data } = await apiClient.put<TutorProfile>(
    '/api/tutors/me/profile',
    {
      name:           profile.name,
      university:     profile.university,
      department:     profile.department,
      year:           profile.year,
      subjects:       profile.subjects,
      classLevels:    profile.classLevels,
      areas:          profile.areas,
      expectedSalary: profile.expectedSalary,
      experience:     profile.experience,
      availability:   profile.availability,
      bio:            profile.bio,
    },
  );
  return data;
}

// ── Categories ────────────────────────────────────────────────────────────

// GET /api/categories — subjects and class levels managed by the admin.
// Public route; sorted by type, then name.
export async function getCategories(): Promise<Category[]> {
  requireApiUrl();
  const { data } = await apiClient.get<Category[]>('/api/categories');
  return data;
}

// ── Posts ─────────────────────────────────────────────────────────────────

// GET /api/posts
// Returns the first page when called without a page argument.
// The server responds with { items: TuitionPost[], total: number }.
export async function getTuitionPosts(
  filters?: PostFilters,
  page = 1,
  limit = 20,
): Promise<{ items: TuitionPost[]; total: number }> {
  requireApiUrl();
  const params: Record<string, string | number> = { page, limit };

  if (filters) {
    if (filters.search.trim())    params.search      = filters.search.trim();
    if (filters.subject)          params.subject     = filters.subject;
    if (filters.classLevel)       params.classLevel  = filters.classLevel;
    if (filters.area)             params.area        = filters.area;
    if (filters.minSalary !== undefined) params.minSalary = filters.minSalary;
    if (filters.maxSalary !== undefined) params.maxSalary = filters.maxSalary;
  }

  const { data } = await apiClient.get<{ items: TuitionPost[]; total: number }>(
    '/api/posts',
    { params },
  );
  return data;
}

// GET /api/posts/:id
export async function getTuitionPost(id: string): Promise<TuitionPost> {
  requireApiUrl();
  const { data } = await apiClient.get<TuitionPost>(`/api/posts/${id}`);
  return data;
}

// ── Applications ──────────────────────────────────────────────────────────

// POST /api/posts/:id/applications
// 201 → the new Application (with its post nested).
// 400 → message too short/long.  409 → post closed or already applied.
export async function applyToPost(
  postId: string,
  message: string,
): Promise<Application> {
  requireApiUrl();
  const { data } = await apiClient.post<Application>(
    `/api/posts/${postId}/applications`,
    { message },
  );
  return data;
}

// GET /api/applications/mine — newest first.
export async function getMyApplications(): Promise<Application[]> {
  requireApiUrl();
  const { data } = await apiClient.get<Application[]>('/api/applications/mine');
  return data;
}

// DELETE /api/applications/:id
// 204 with no body, so the caller removes the item from its own list.
// 409 → the application is no longer pending (accepted or rejected).
export async function withdrawApplication(id: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/applications/${id}`);
}
