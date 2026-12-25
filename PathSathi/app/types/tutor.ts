// types/tutor.ts
// Shared domain types for the Tutor module.

export type PostStatus = 'open' | 'closed';

// 'withdrawn' removed: the app no longer tracks withdrawn applications.
// The DB still has the value but we delete the row instead (DELETE /api/applications/:id).
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';

// 'approved' is the DB value; the server maps it to 'verified' before sending.
export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface TuitionPost {
  id: string;
  title: string;
  subject: string;
  classLevel: string;
  area: string;
  salary: number;
  daysPerWeek: number;
  description: string;
  status: PostStatus;
  guardianName: string;
  createdAt: string;
}

export interface Application {
  id: string;
  postId: string;
  message: string;
  status: ApplicationStatus;
  appliedAt: string;
  post: TuitionPost;
}

export interface TutorProfile {
  id: string;
  name: string;
  university: string;
  department: string;
  year: string;
  subjects: string[];
  classLevels: string[];
  areas: string[];
  expectedSalary: number;
  experience: string;
  availability: string[];
  bio: string;
  verification: { status: VerificationStatus; reason?: string };
}

export interface PostFilters {
  search: string;
  subject?: string;
  classLevel?: string;
  area?: string;
  minSalary?: number;
  maxSalary?: number;
}
