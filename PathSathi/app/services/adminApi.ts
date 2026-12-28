// services/adminApi.ts
// Real API calls for the Admin module.
// All functions use the shared apiClient from services/api.ts.
// ApiError is re-exported from there — do not define a local one.

import { apiClient, ApiError } from './api';
export { ApiError };

import type {
  AdminUser,
  Category,
  CategoryType,
  CreateModeratorForm,
  Moderator,
  PlatformStats,
  UserFilters,
  UserStatus,
} from '../types/admin';

// ── GET /api/admin/stats ─────────────────────────────────────────
export async function getAdminStats(): Promise<PlatformStats> {
  const { data } = await apiClient.get<PlatformStats>('/api/admin/stats');
  return data;
}

// ── GET /api/admin/users ─────────────────────────────────────────
export async function getUsers(
  filters: UserFilters,
  page = 1,
  limit = 20,
): Promise<{ items: AdminUser[]; total: number }> {
  const params: Record<string, string | number> = { page, limit };
  if (filters.search.trim()) params.search = filters.search.trim();
  if (filters.role   !== 'all') params.role   = filters.role;
  if (filters.status !== 'all') params.status = filters.status;

  const { data } = await apiClient.get<{ items: AdminUser[]; total: number }>(
    '/api/admin/users',
    { params },
  );
  return data;
}

// ── GET /api/admin/users/:id ─────────────────────────────────────
export async function getUserById(id: string): Promise<AdminUser> {
  const { data } = await apiClient.get<AdminUser>(`/api/admin/users/${id}`);
  return data;
}

// ── PATCH /api/admin/users/:id/status ───────────────────────────
export async function updateUserStatus(
  id: string,
  status: UserStatus,
): Promise<AdminUser> {
  const { data } = await apiClient.patch<AdminUser>(
    `/api/admin/users/${id}/status`,
    { status },
  );
  return data;
}

// ── GET /api/admin/moderators ────────────────────────────────────
export async function getModerators(): Promise<Moderator[]> {
  const { data } = await apiClient.get<Moderator[]>('/api/admin/moderators');
  return data;
}

// ── POST /api/admin/moderators ───────────────────────────────────
export async function createModerator(
  form: CreateModeratorForm,
): Promise<Moderator> {
  const { data } = await apiClient.post<Moderator>('/api/admin/moderators', {
    name:     form.name.trim(),
    email:    form.email.trim().toLowerCase(),
    password: form.password,
  });
  return data;
}

// ── DELETE /api/admin/moderators/:id ────────────────────────────
export async function deleteModerator(id: string): Promise<void> {
  await apiClient.delete(`/api/admin/moderators/${id}`);
}

// ── GET /api/categories?type= ────────────────────────────────────
// Categories list comes from the shared GET /api/categories endpoint.
export async function getCategories(type: CategoryType): Promise<Category[]> {
  const { data } = await apiClient.get<Category[]>('/api/categories', {
    params: { type },
  });
  return data;
}

// ── POST /api/admin/categories ───────────────────────────────────
export async function createCategory(
  name: string,
  type: CategoryType,
): Promise<Category> {
  const { data } = await apiClient.post<Category>('/api/admin/categories', {
    name: name.trim(),
    type,
  });
  return data;
}

// ── PATCH /api/admin/categories/:id ─────────────────────────────
export async function updateCategory(
  id: string,
  name: string,
): Promise<Category> {
  const { data } = await apiClient.patch<Category>(
    `/api/admin/categories/${id}`,
    { name: name.trim() },
  );
  return data;
}

// ── DELETE /api/admin/categories/:id ────────────────────────────
export async function deleteCategory(id: string): Promise<void> {
  await apiClient.delete(`/api/admin/categories/${id}`);
}
