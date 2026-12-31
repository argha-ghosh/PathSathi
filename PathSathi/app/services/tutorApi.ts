import type {
    AcceptNotification,
    AcceptNotificationsResponse,
    Application,
    Category,
    DocType,
    PickedFile,
    PostFilters,
    RecommendationsPage,
    TuitionPost,
    TutorDocument,
    TutorPreferences,
    TutorProfile,
} from '../types/tutor';
import { API_BASE_URL, ApiError, apiClient, IS_REAL_API } from './api';

function requireApiUrl(): void {
  if (!IS_REAL_API) {
    throw new ApiError(
      'CONFIG_ERROR',
      'EXPO_PUBLIC_API_URL is not set. Add it to app/.env and restart Expo with "npx expo start -c".',
      0,
    );
  }
}

export async function getMyProfile(): Promise<TutorProfile> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorProfile>('/api/tutors/me/profile');
  return data;
}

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

export async function getCategories(): Promise<Category[]> {
  requireApiUrl();
  const { data } = await apiClient.get<Category[]>('/api/categories');
  return data;
}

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

export async function getTuitionPost(id: string): Promise<TuitionPost> {
  requireApiUrl();
  const { data } = await apiClient.get<TuitionPost>(`/api/posts/${id}`);
  return data;
}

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

export async function getMyApplications(): Promise<Application[]> {
  requireApiUrl();
  const { data } = await apiClient.get<Application[]>('/api/applications/mine');
  return data;
}

export async function getMyDocuments(): Promise<TutorDocument[]> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorDocument[]>('/api/tutors/me/documents');
  return data;
}

// apiClient sends JSON by default, so for this call we:
//   - set Content-Type to multipart/form-data (React Native adds the boundary)
//   - stop axios from turning the FormData into JSON (transformRequest)
//   - allow 60 s instead of 15 s, because photos can be slow on mobile data
export async function uploadDocument(
  file: PickedFile,
  docType: DocType,
): Promise<TutorDocument> {
  requireApiUrl();
  const form = new FormData();
  form.append('docType', docType);
  // React Native's FormData accepts { uri, name, type } for a file on the phone.
  form.append('file', {
    uri:  file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);

  const { data } = await apiClient.post<TutorDocument>(
    '/api/tutors/me/documents',
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (body) => body,
      timeout: 60_000,
    },
  );
  return data;
}

export async function deleteDocument(id: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/tutors/me/documents/${id}`);
}

export async function getMyPreferences(): Promise<TutorPreferences | null> {
  requireApiUrl();
  const { data } = await apiClient.get<TutorPreferences | null>('/api/tutors/me/preferences');
  return data ?? null;
}

export async function saveMyPreferences(prefs: TutorPreferences): Promise<TutorPreferences> {
  requireApiUrl();
  const { data } = await apiClient.put<TutorPreferences>('/api/tutors/me/preferences', {
    subjects:    prefs.subjects,
    classLevels: prefs.classLevels,
    areas:       prefs.areas,
    minSalary:   prefs.minSalary,
  });
  return data;
}

export async function getRecommendations(
  page = 1,
  limit = 20,
): Promise<RecommendationsPage> {
  requireApiUrl();
  const { data } = await apiClient.get<RecommendationsPage>(
    '/api/tutors/me/recommendations',
    { params: { page, limit } },
  );
  return data;
}

export function toFullFileUrl(fileUrl: string): string {
  return `${API_BASE_URL}${fileUrl}`;
}

export async function withdrawApplication(id: string): Promise<void> {
  requireApiUrl();
  await apiClient.delete(`/api/applications/${id}`);
}

export async function getAcceptNotifications(): Promise<AcceptNotification[]> {
  requireApiUrl();
  const { data } = await apiClient.get<AcceptNotificationsResponse>(
    '/api/tutors/me/notifications',
  );
  return data.items;
}

export async function markNotificationsSeen(ids: string[]): Promise<void> {
  requireApiUrl();
  await apiClient.patch('/api/tutors/me/notifications/seen', { ids });
}
