// services/studentApi.ts
// Real API calls for the Student module (Part A).
// Every function uses apiClient (Axios) from services/api.ts and throws
// ApiError from that same file — there is no local ApiError and no mock
// fallback anywhere in this module.
//
// EXPO_PUBLIC_API_URL must be set in app/.env; without it every call
// throws a clear CONFIG_ERROR that the screens surface with Retry.

import type {
  CanReviewResponse,
  CreatePostPayload,
  Review,
  StudentApplication,
  StudentApplicationStatus,
  StudentPostStatus,
  StudentTuitionPost,
  SubmitReviewResponse,
  TutorFilters,
  TutorProfilePublic,
  TutorsPage,
} from '../types/student';
import { ApiError, apiClient, IS_REAL_API } from './api';

function requireApiUrl(): void {
  if (!IS_REAL_API) {
    throw new ApiError(
      'CONFIG_ERROR',
      'EXPO_PUBLIC_API_URL is not set. Add it to app/.env and restart Expo with "npx expo start -c".',
      0,
    );
  }
}

// ── Tutor browsing ────────────────────────────────────────────────

// GET /api/tutors — approved tutors with filters and pagination.
// Server answers { items, total }; rating and reviewCount come from reviews.
export async function getTutors(
  filters?: TutorFilters,
  page = 1,
  limit = 20,
): Promise<TutorsPage> {
  requireApiUrl();
  const params: Record<string, string | number> = { page, limit };
  if (filters) {
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.subject)       params.subject = filters.subject;
    if (filters.classLevel)    params.classLevel = filters.classLevel;
    if (filters.area)          params.area = filters.area;
    if (filters.minSalary !== undefined) params.minSalary = filters.minSalary;
    if (filters.maxSalary !== undefined) params.maxSalary = filters.maxSalary;
  }
  const { data } = await apiClient.get<TutorsPage>('/api/tutors', { params });
  return data;
}

// GET /api/tutors/:id — one approved tutor. 404 for unknown ids.
export async function getTutorById(id: string): Promise<TutorProfilePublic> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorProfilePublic>(`/api/tutors/${id}`);
  return data;
}

// ── My tuition posts ─────────────────────────────────────────────

// POST /api/posts — 201 with the created post (applicantCount starts at 0).
// 400 when a field fails validation.
export async function createTuitionPost(payload: CreatePostPayload): Promise<StudentTuitionPost> {
  requireApiUrl();
  const { data } = await apiClient.post<StudentTuitionPost>('/api/posts', payload);
  return data;
}

// GET /api/posts/mine — my posts, newest first, each with applicantCount.
export async function getMyPosts(): Promise<StudentTuitionPost[]> {
  requireApiUrl();
  const { data } = await apiClient.get<StudentTuitionPost[]>('/api/posts/mine');
  return data;
}

// DELETE /api/posts/:id — soft-deletes by setting status to 'removed'.
// 204 on success; 404 if not mine; 409 if already removed.
export async function deletePost(postId: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/posts/${postId}`);
}

// PATCH /api/posts/:id/status — open or close my own post.
// 404 if the post is not mine; 409 if it already has that status.
export async function updatePostStatus(
  postId: string,
  status: StudentPostStatus,
): Promise<StudentTuitionPost> {
  requireApiUrl();
  const { data } = await apiClient.patch<StudentTuitionPost>(
    `/api/posts/${postId}/status`,
    { status },
  );
  return data;
}

// ── Applications on my posts ──────────────────────────────────────

// GET /api/posts/:id/applications — applicants for my post, newest first.
export async function getPostApplications(postId: string): Promise<StudentApplication[]> {
  requireApiUrl();
  const { data } = await apiClient.get<StudentApplication[]>(`/api/posts/${postId}/applications`);
  return data;
}

// PATCH /api/applications/:id/status — accept or reject a pending application.
// Accepting runs server-side in one transaction: the tutor is accepted, the
// post closes and the other pending applications are rejected. 409 when the
// application is no longer pending.
export async function updateApplicationStatus(
  applicationId: string,
  status: Exclude<StudentApplicationStatus, 'pending'>,
): Promise<StudentApplication> {
  requireApiUrl();
  const { data } = await apiClient.patch<StudentApplication>(
    `/api/applications/${applicationId}/status`,
    { status },
  );
  return data;
}

// ── Saved tutors (bookmarks) ──────────────────────────────────────

// GET /api/saved-tutors — tutors I saved, most recent save first.
export async function getSavedTutors(): Promise<TutorProfilePublic[]> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorProfilePublic[]>('/api/saved-tutors');
  return data;
}

// POST /api/saved-tutors — 201 saved; 409 when already saved.
export async function saveTutor(tutorId: string): Promise<TutorProfilePublic> {
  requireApiUrl();
  const { data } = await apiClient.post<{ tutorId: string; tutor: TutorProfilePublic }>(
    '/api/saved-tutors',
    { tutorId },
  );
  return data.tutor;
}

// DELETE /api/saved-tutors/:tutorId — 204 unsaved; 404 if never saved.
export async function unsaveTutor(tutorId: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/saved-tutors/${tutorId}`);
}

// ── Reports (N2) ──────────────────────────────────────────────────

// POST /api/reports — file a report against a tutor.
export async function submitReport(payload: import('../types/student').CreateReportPayload): Promise<import('../types/student').Report> {
  requireApiUrl();
  const { data } = await apiClient.post<import('../types/student').Report>('/api/reports', payload);
  return data;
}

// GET /api/reports/mine — my own reports, newest first.
export async function getMyReports(): Promise<import('../types/student').Report[]> {
  requireApiUrl();
  const { data } = await apiClient.get<import('../types/student').Report[]>('/api/reports/mine');
  return data;
}

// GET /api/tutors/:id/reviews — list of reviews, newest first.
export async function getTutorReviews(tutorId: string): Promise<Review[]> {
  requireApiUrl();
  const { data } = await apiClient.get<Review[]>(`/api/tutors/${tutorId}/reviews`);
  return data;
}

// GET /api/tutors/:id/can-review — whether the logged-in student may submit.
export async function canReviewTutor(tutorId: string): Promise<CanReviewResponse> {
  requireApiUrl();
  const { data } = await apiClient.get<CanReviewResponse>(`/api/tutors/${tutorId}/can-review`);
  return data;
}

// POST /api/tutors/:id/reviews — submit a review.
// Returns the new review plus updated aggregate { rating, reviewCount }.
// 400 bad input, 403 no accepted app, 409 already reviewed.
export async function submitReview(
  tutorId: string,
  rating: number,
  comment: string,
): Promise<SubmitReviewResponse> {
  requireApiUrl();
  const { data } = await apiClient.post<SubmitReviewResponse>(
    `/api/tutors/${tutorId}/reviews`,
    { rating, comment },
  );
  return data;
}
