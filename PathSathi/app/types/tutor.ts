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
  subjects: string[];      // at least one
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

// ── Preferences and recommended tuitions ────────────────────────────────

// GET / PUT /api/tutors/me/preferences
export interface TutorPreferences {
  subjects: string[];      // at least one
  classLevels: string[];   // empty = any class level
  areas: string[];         // empty = any area
  minSalary: number | null; // null = no minimum
}

// Which preference a post matched.
export type MatchKey = 'subject' | 'classLevel' | 'area' | 'salary';

// A normal post plus how well it matches my preferences.
export interface RecommendedPost extends TuitionPost {
  matchScore: number;     // 1..maxScore
  matched: MatchKey[];    // e.g. ['subject', 'area']
}

// GET /api/tutors/me/recommendations
export interface RecommendationsPage {
  items: RecommendedPost[];
  total: number;
  maxScore: number;        // 1 + number of optional preferences I set
  hasPreferences: boolean; // false → I have never saved preferences
}

// One "your application was accepted" notification.
// GET /api/tutors/me/notifications → { items, count }
export interface AcceptNotification {
  applicationId: string;
  postId: string;
  postTitle: string;
  guardianName: string;
  appliedAt: string;      // ISO string
}

export interface AcceptNotificationsResponse {
  items: AcceptNotification[];
  count: number;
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
