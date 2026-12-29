// types/moderation.ts
// TypeScript types matching the camelCase JSON returned by /api/moderation/*.

export type TutorVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface DashboardStats {
  pendingVerifications: number;
  approvedTutors: number;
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

export interface ReportWarningSummary {
  id: string;
  userId: string;
  moderatorId: string;
  reason: string;
  severity: 'low' | 'medium' | 'high';
  status: 'active' | 'revoked';
  createdAt: string;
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
  warning?: ReportWarningSummary;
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
