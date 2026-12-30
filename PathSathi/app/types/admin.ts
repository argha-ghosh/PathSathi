export type UserRole = 'student' | 'tutor' | 'moderator' | 'admin';

export type UserStatus = 'active' | 'suspended' | 'banned';

export type CategoryType = 'subject' | 'class_level';

export interface PlatformStats {
  totalUsers: number;
  totalTutors: number;
  totalStudents: number;
  totalModerators: number;
  activePosts: number;
  acceptedApplications: number;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  joinedAt: string;
}

export interface UserFilters {
  search: string;
  role: UserRole | 'all';
  status: UserStatus | 'all';
}

export interface Moderator {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
}

export interface CreateModeratorForm {
  name: string;
  email: string;
  password: string;
}

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
}
