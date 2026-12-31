export type PostStatus = 'open' | 'closed';

// Withdrawing deletes the application (DELETE /api/applications/:id),
// so there is no separate status for it.
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';

// 'approved' is the DB value; the server maps it to 'verified' before sending.
export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface TuitionPost {
  id: string;
  title: string;
  subjects: string[];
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

export type DocType = 'nid' | 'student_id' | 'certificate';

export type DocumentStatus = 'pending' | 'approved' | 'rejected';

export interface TutorDocument {
  id: string;
  docType: DocType;
  status: DocumentStatus;
  reviewComment: string | null;
  uploadedAt: string;
  // Relative link "/api/files/<token>", valid for about 15 minutes.
  fileUrl: string;
}

export interface PickedFile {
  uri: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  size: number | null;
  kind: 'image' | 'pdf';
}

export interface TutorPreferences {
  subjects: string[];
  classLevels: string[];   // empty = any class level
  areas: string[];         // empty = any area
  minSalary: number | null; // null = no minimum
}

export type MatchKey = 'subject' | 'classLevel' | 'area' | 'salary';

export interface RecommendedPost extends TuitionPost {
  matchScore: number;
  matched: MatchKey[];
}

export interface RecommendationsPage {
  items: RecommendedPost[];
  total: number;
  maxScore: number;        // 1 + number of optional preferences I set
  hasPreferences: boolean; // false → I have never saved preferences
}

export interface AcceptNotification {
  applicationId: string;
  postId: string;
  postTitle: string;
  guardianName: string;
  appliedAt: string;
}

export interface AcceptNotificationsResponse {
  items: AcceptNotification[];
  count: number;
}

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
