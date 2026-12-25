// types/tutor.ts
// Shared domain types for the Tutor module.

export type PostStatus = 'open' | 'closed';

// Withdrawing deletes the application (DELETE /api/applications/:id),
// so there is no separate status for it.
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

// ── Verification documents ──────────────────────────────────────────────

export type DocType = 'nid' | 'student_id' | 'certificate';

// Set by a moderator; the tutor can only delete while 'pending'.
export type DocumentStatus = 'pending' | 'approved' | 'rejected';

// One row from GET /api/tutors/me/documents.
export interface TutorDocument {
  id: string;
  docType: DocType;
  status: DocumentStatus;
  reviewComment: string | null;
  uploadedAt: string;
  // Relative link "/api/files/<token>", valid for about 15 minutes.
  fileUrl: string;
}

// A file picked on the phone, before it is uploaded.
export interface PickedFile {
  uri: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  size: number | null; // bytes; null if the picker did not report it
  kind: 'image' | 'pdf';
}

// One row from GET /api/categories.
export interface Category {
  id: string;
  type: 'subject' | 'class_level';
  name: string;
}

export interface PostFilters {
  search: string;
  subject?: string;
  classLevel?: string;
  area?: string;
  minSalary?: number;
  maxSalary?: number;
}
