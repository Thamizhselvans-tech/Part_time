export const USER_ROLES = ['worker', 'employer', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PUBLIC_REGISTER_ROLES = ['worker', 'employer'] as const;
export type PublicRegisterRole = (typeof PUBLIC_REGISTER_ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended', 'blocked'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const MATCHING_MODES = ['area', 'pincode', 'taluk', 'district'] as const;
export type MatchingMode = (typeof MATCHING_MODES)[number];

export const JOB_TYPES = [
  'part-time',
  'full-time',
  'daily-wage',
  'temporary',
  'freelance',
  'internship',
  'local',
  'remote',
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const EMPLOYMENT_TYPES = [
  'daily',
  'part-time',
  'temporary',
  'event-based',
  'project-based',
] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const PAYMENT_FREQUENCIES = [
  'daily',
  'weekly',
  'monthly',
  'per-event',
  'on-completion',
] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const JOB_STATUSES = [
  'draft',
  'open',
  'filled',
  'in_progress',
  'completed',
  'cancelled',
  'expired',
  'active',
  'closed',
  'removed',
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const WORK_MODES = ['on-site', 'remote', 'hybrid'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const SALARY_TYPES = ['hourly', 'daily', 'weekly', 'monthly', 'fixed', 'negotiable'] as const;
export type SalaryType = (typeof SALARY_TYPES)[number];

export const APPLICATION_STATUSES = [
  'applied',
  'viewed',
  'shortlisted',
  'accepted',
  'rejected',
  'withdrawn',
  'notified',
  'confirmed',
  'expired',
  'cancelled',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const EMPLOYER_STATUS_TRANSITIONS: ApplicationStatus[] = [
  'viewed',
  'shortlisted',
  'accepted',
  'confirmed',
  'rejected',
];

export const EMPLOYER_TYPES = [
  'shop',
  'restaurant',
  'small-business',
  'company',
  'individual',
  'other',
] as const;
export type EmployerType = (typeof EMPLOYER_TYPES)[number];

export const VERIFICATION_STATUSES = [
  'unverified',
  'pending',
  'verified',
  'rejected',
  'additional_docs_required',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const ATTENDANCE_STATUSES = ['present', 'late', 'absent', 'checked_in', 'checked_out', 'verified'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'paid', 'disputed', 'cancelled'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'application_received',
  'application_viewed',
  'application_shortlisted',
  'application_accepted',
  'application_rejected',
  'new_message',
  'relevant_job',
  'report_resolved',
  'system',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const REPORT_STATUSES = ['open', 'under_review', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_REASONS = [
  'fake_job',
  'scam_or_fee',
  'harassment',
  'inappropriate_content',
  'spam',
  'impersonation',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const UPLOAD_LIMITS = {
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024, // 5 MB
  ALLOWED_IMAGE_MIME_TYPES: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'] as const,
  ALLOWED_RESUME_MIME_TYPES: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ] as const,
} as const;

export const TOKEN_LIFETIMES = {
  ACCESS_TOKEN_EXPIRY: '15m',
  REFRESH_TOKEN_DAYS: 7,
} as const;
