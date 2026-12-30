// types/moderation.ts
// TypeScript types matching the camelCase JSON returned by /api/moderation/*.

export type TutorVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface DashboardStats {
  pendingVerifications: number;
  approvedTutors: number;
  pendingDocuments: number;
  openReports: number;
  processedReports: number;
  escalatedCases: number;
  actionsRecorded: number;
}

export interface PendingTutor {
  id: string; // tutor's user_id (matches :id in PATCH /tutors/:id/verification)
  userId: string;
  profileId: string;
  name: string;
  email: string;
  phone: string | null;
  accountStatus: string;
  bio: string;
  education: string;
  experience: string;
  subjects: string[];
  classLevels: string[];
  areas: string[];
  expectedSalary: number | null;
  availability: string;
  university: string | null;
  department: string | null;
  studyYear: string | null;
  verificationStatus: TutorVerificationStatus;
  rejectionReason: string | null;
  isVerified: boolean;
  createdAt: string;
}

export type ReportTargetType = 'post' | 'user';
export type ReportStatus = 'open' | 'actioned' | 'dismissed' | 'escalated';
export type ReportAction = 'dismiss' | 'remove' | 'warn' | 'escalate';

export interface ReportFilters {
  status?: ReportStatus;
  targetType?: ReportTargetType;
}

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetMissing: boolean;
  postTitle: string | null;
  postDetails: string | null;
  postStatus: string | null;
  targetUserId: string | null;
  targetUserName: string | null;
  targetUserRole: string | null;
  targetUserStatus: string | null;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
}

// ── Warning (strike) system ──────────────────────────────────────

export type WarningSeverity = 'low' | 'medium' | 'high';

export interface Warning {
  id: string;
  userId: string;
  moderatorId: string;
  moderatorName: string | null;
  reason: string;
  severity: WarningSeverity;
  status: 'active' | 'revoked';
  createdAt: string;
}

// GET /api/moderation/users/:id/warnings
export interface UserWarnings {
  user: { id: string; name: string; email: string; role: string; status: string };
  warnings: Warning[]; // newest first
  activeCount: number;
  hasOpenEscalation: boolean;
}

// POST /api/moderation/warnings
export interface IssueWarningResponse {
  warning: Warning;
  activeWarnings: number;
  escalated: boolean; // true when this warning opened a new case for the admin
  escalationId: string | null;
}

// ── Document review ──────────────────────────────────────────────

export type ReviewDocType = 'nid' | 'student_id' | 'certificate';

export interface ReviewDocument {
  id: string;
  tutorId: string;
  tutorName: string;
  tutorEmail: string;
  tutorVerified: boolean;
  docType: ReviewDocType;
  status: 'pending' | 'approved' | 'rejected';
  reviewComment: string | null;
  uploadedAt: string;
  fileKind: 'image' | 'pdf';
  fileUrl: string; // short-lived link, 15 minutes
}

export interface DocumentDecisionResponse {
  document: ReviewDocument;
  tutorVerified: boolean;
}

export interface ReportEscalationSummary {
  id: string;
  userId: string;
  reportId: string | null;
  source: 'auto' | 'moderator';
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface ReportDecisionResponse {
  report: ModerationReport;
  action: string;
  // Only for "warn" (same fields as POST /warnings)
  warning?: Warning;
  activeWarnings?: number;
  escalated?: boolean;
  escalation?: ReportEscalationSummary;
}

export interface ModerationHistoryItem {
  id: string;
  moderatorId: string;
  moderatorName: string;
  action: string;
  targetType: string;
  targetId: string;
  targetName: string;
  note: string;
  createdAt: string;
}

export interface ModerationHistoryPage {
  items: ModerationHistoryItem[];
  total: number;
  page: number;
  limit: number;
}
