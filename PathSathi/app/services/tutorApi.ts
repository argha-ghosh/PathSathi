// services/tutorApi.ts
// Real API calls for the Tutor module.
// Every function uses apiClient (Axios) from services/api.ts.
// EXPO_PUBLIC_API_URL must be set in the app's .env file — if it is missing,
// every call will fail with a NETWORK_ERROR and the hooks will show their
// error + Retry states.

import type {
    Application,
    PostFilters,
    TuitionPost,
    TutorProfile,
} from '../types/tutor';
import { apiClient } from './api';

// ── Profile ───────────────────────────────────────────────────────────────

// GET /api/tutors/me/profile
export async function getMyProfile(): Promise<TutorProfile> {
  const { data } = await apiClient.get<TutorProfile>('/api/tutors/me/profile');
  return data;
}

// PUT /api/tutors/me/profile
export async function updateMyProfile(
  profile: Omit<TutorProfile, 'id' | 'verification'>,
): Promise<TutorProfile> {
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

// ── Posts ─────────────────────────────────────────────────────────────────

// GET /api/posts
// Returns the first page when called without a page argument.
// The server responds with { items: TuitionPost[], total: number }.
export async function getTuitionPosts(
  filters?: PostFilters,
  page = 1,
  limit = 20,
): Promise<{ items: TuitionPost[]; total: number }> {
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
  const { data } = await apiClient.get<TuitionPost>(`/api/posts/${id}`);
  return data;
}

// ── Applications ──────────────────────────────────────────────────────────

// POST /api/posts/:id/applications
export async function applyToPost(
  postId: string,
  message: string,
): Promise<Application> {
  const { data } = await apiClient.post<Application>(
    `/api/posts/${postId}/applications`,
    { message },
  );
  return data;
}

// GET /api/applications/mine
export async function getMyApplications(): Promise<Application[]> {
  const { data } = await apiClient.get<Application[]>('/api/applications/mine');
  return data;
}

// DELETE /api/applications/:id
// Removes a pending application so the tutor can apply again.
export async function deleteApplication(id: string): Promise<void> {
  await apiClient.delete(`/api/applications/${id}`);
}
