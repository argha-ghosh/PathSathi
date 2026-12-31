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

export async function getTutorById(id: string): Promise<TutorProfilePublic> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorProfilePublic>(`/api/tutors/${id}`);
  return data;
}

export async function createTuitionPost(payload: CreatePostPayload): Promise<StudentTuitionPost> {
  requireApiUrl();
  const { data } = await apiClient.post<StudentTuitionPost>('/api/posts', payload);
  return data;
}

export async function getMyPosts(): Promise<StudentTuitionPost[]> {
  requireApiUrl();
  const { data } = await apiClient.get<StudentTuitionPost[]>('/api/posts/mine');
  return data;
}

export async function deletePost(postId: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/posts/${postId}`);
}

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

export async function getPostApplications(postId: string): Promise<StudentApplication[]> {
  requireApiUrl();
  const { data } = await apiClient.get<StudentApplication[]>(`/api/posts/${postId}/applications`);
  return data;
}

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

export async function getSavedTutors(): Promise<TutorProfilePublic[]> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorProfilePublic[]>('/api/saved-tutors');
  return data;
}

export async function saveTutor(tutorId: string): Promise<TutorProfilePublic> {
  requireApiUrl();
  const { data } = await apiClient.post<{ tutorId: string; tutor: TutorProfilePublic }>(
    '/api/saved-tutors',
    { tutorId },
  );
  return data.tutor;
}

export async function unsaveTutor(tutorId: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/saved-tutors/${tutorId}`);
}

export async function submitReport(payload: import('../types/student').CreateReportPayload): Promise<import('../types/student').Report> {
  requireApiUrl();
  const { data } = await apiClient.post<import('../types/student').Report>('/api/reports', payload);
  return data;
}

export async function getMyReports(): Promise<import('../types/student').Report[]> {
  requireApiUrl();
  const { data } = await apiClient.get<import('../types/student').Report[]>('/api/reports/mine');
  return data;
}

export async function getTutorReviews(tutorId: string): Promise<Review[]> {
  requireApiUrl();
  const { data } = await apiClient.get<Review[]>(`/api/tutors/${tutorId}/reviews`);
  return data;
}

export async function canReviewTutor(tutorId: string): Promise<CanReviewResponse> {
  requireApiUrl();
  const { data } = await apiClient.get<CanReviewResponse>(`/api/tutors/${tutorId}/can-review`);
  return data;
}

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
