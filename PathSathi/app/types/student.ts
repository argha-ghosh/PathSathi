// types/student.ts
// Domain types for the Student module, matched 1:1 to the JSON the
// Student API routes return (camelCase, NUMERIC as numbers, ISO dates).
// Reviews (N1) and reports (N2) get their types when those branches land.

export interface StudentUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'student';
}

// ── Tutor profile (read-only, public student view) ───────────────
// No photo and no teaching method: neither exists in the database.
// 'education' backs up 'university' on screens when university is empty.
export type TutorVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface TutorProfilePublic {
  id: string;
  name: string;
  bio: string;
  education?: string;
  university: string;
  department: string;
  year: string;
  subjects: string[];
  classLevels: string[];
  areas: string[];
  expectedSalary: number;
  experience: string;
  availability: string[];
  verification: { status: TutorVerificationStatus };
  rating: number;
  reviewCount: number;
  // Legacy mock-only fields: the API never sends these (tutors have no
  // photo or teaching method in the database) and no screen reads them.
  // They stay optional so untouched shared mock files still typecheck.
  photo?: string;
  teachingMethod?: string;
}

// Compact tutor summary nested in each applicant card.
export interface TutorSummary {
  id: string;
  name: string;
  university: string;
  education?: string;
  subjects: string[];
  expectedSalary: number;
  rating: number;
  reviewCount: number;
}

// ── Student tuition post ─────────────────────────────────────────
export type StudentPostStatus = 'open' | 'closed';
export type TutorGender = 'Male' | 'Female' | 'Any';
export type TeachingMethod = 'Home Tuition' | 'Online' | 'Both';

export interface StudentTuitionPost {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  subjects: string[];      // at least one
  classLevel: string;
  numberOfStudents: number | null;
  tutorGender: TutorGender | null;
  teachingMethod: TeachingMethod | null;
  daysPerWeek: number;
  preferredTime: string | null;
  division: string | null;
  district: string | null;
  area: string;
  minSalary: number;
  maxSalary: number | null;
  description: string;
  status: StudentPostStatus;
  createdAt: string;
  applicantCount: number;
}

// Payload for POST /api/posts. Salary semantics: the form's minimum
// salary is stored as the post's salary; maximum goes to max_salary.
export interface CreatePostPayload {
  title: string;
  subjects: string[];      // at least one
  classLevel: string;
  area: string;
  daysPerWeek: number;
  minSalary: number;
  maxSalary: number;
  description: string;
  numberOfStudents?: number;
  tutorGender?: TutorGender;
  teachingMethod?: TeachingMethod;
  preferredTime?: string;
  division?: string;
  district?: string;
}

// ── Applications on my posts ─────────────────────────────────────
export type StudentApplicationStatus = 'pending' | 'accepted' | 'rejected';

export interface StudentApplication {
  id: string;
  postId: string;
  tutorId: string;
  tutor: TutorSummary;
  message: string;
  status: StudentApplicationStatus;
  appliedAt: string;
}

// ── Reviews (N1) ────────────────────────────────────────────────
// Server never returns studentId — only the reviewer's display name.
export interface Review {
  id: string;
  tutorId: string;
  studentName: string;
  rating: number;
  comment: string;
  createdAt: string;
  // Legacy mock-only: the API never sends this. Stays optional so
  // mocks/reviews.ts typechecks without modification.
  studentId?: string;
}

// POST /api/tutors/:id/reviews response
export interface SubmitReviewResponse {
  review: Review;
  rating: number;      // updated running average
  reviewCount: number; // updated total
}

export interface CanReviewResponse {
  allowed: boolean;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface BookingRequest {
  id: string;
  studentId: string;
  tutorId: string;
  tutor: TutorProfilePublic;
  teachingMethod: string;
  daysPerWeek: number;
  preferredTime: string;
  message: string;
  status: BookingStatus;
  createdAt: string;
}

// ── Reports (N2) ────────────────────────────────────────────────
export type ReportReason =
  | 'fake_profile'
  | 'scam_or_advance_fee'
  | 'inappropriate_content'
  | 'other';

export type ReportStatus = 'open' | 'actioned' | 'dismissed' | 'escalated';

export interface Report {
  id: string;
  targetType: 'user' | 'post'; // a tutor, or a tuition post (reported by a tutor)
  targetId: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
}

export interface CreateReportPayload {
  targetType: 'user' | 'post';
  targetId: string;
  reason: ReportReason;
  details?: string;
}

// ── Tutor browsing filters ──────────────────────────────────────
// No teachingMethod filter: tutors have none in the database.
export interface TutorFilters {
  search: string;
  subject?: string;
  classLevel?: string;
  area?: string;
  minSalary?: number;
  maxSalary?: number;
}

export interface TutorsPage {
  items: TutorProfilePublic[];
  total: number;
}
