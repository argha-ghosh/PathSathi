// types/index.ts — PathSathi Student Module types

// ── Auth ────────────────────────────────────────────────────────
export interface StudentUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'student';
}

// ── Tutor Profile (read-only from student's perspective) ────────
export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface TutorProfile {
  id: string;
  name: string;
  photo?: string;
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
  teachingMethod: 'Home' | 'Online' | 'Both';
  verification: { status: VerificationStatus; reason?: string };
  rating: number;        // average 0–5
  reviewCount: number;
}

// ── Tuition Post ────────────────────────────────────────────────
export type PostStatus = 'open' | 'filled' | 'closed';
export type TeachingMethod = 'Home Tuition' | 'Online' | 'Both';
export type TutorGender = 'Male' | 'Female' | 'Any';

export interface TuitionPost {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  subject: string;
  classLevel: string;
  numberOfStudents: number;
  tutorGender: TutorGender;
  teachingMethod: TeachingMethod;
  daysPerWeek: number;
  preferredTime: string;
  division: string;
  district: string;
  area: string;
  minSalary: number;
  maxSalary: number;
  description: string;
  status: PostStatus;
  createdAt: string;
  applicantCount: number;
}

// ── Application (tutor applies to student's post) ───────────────
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';

export interface Application {
  id: string;
  postId: string;
  tutorId: string;
  tutor: TutorProfile;
  message: string;
  status: ApplicationStatus;
  appliedAt: string;
}

// ── Rating & Review ─────────────────────────────────────────────
export interface Review {
  id: string;
  tutorId: string;
  studentId: string;
  studentName: string;
  rating: number;       // 1–5
  comment: string;
  createdAt: string;
}

// ── Filters ─────────────────────────────────────────────────────
export interface TutorFilters {
  search: string;
  subject?: string;
  classLevel?: string;
  area?: string;
  minSalary?: number;
  maxSalary?: number;
  teachingMethod?: string;
}
