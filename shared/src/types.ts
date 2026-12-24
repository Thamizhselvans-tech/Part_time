import { z } from 'zod';
import {
  AccountStatus,
  ApplicationStatus,
  AttendanceStatus,
  EmployerType,
  EmploymentType,
  JobStatus,
  JobType,
  MatchingMode,
  NotificationType,
  PaymentFrequency,
  PaymentStatus,
  ReportReason,
  ReportStatus,
  SalaryType,
  UserRole,
  VerificationStatus,
  WorkMode,
} from './enums';
import {
  applyJobSchema,
  createJobSchema,
  employerProfileSchema,
  jobSearchQuerySchema,
  locationSchema,
  loginSchema,
  registerSchema,
  updateJobSchema,
  workerProfileSchema,
} from './schemas';

export type LocationDTO = z.infer<typeof locationSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type WorkerProfileInput = z.infer<typeof workerProfileSchema>;
export type EmployerProfileInput = z.infer<typeof employerProfileSchema>;
export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type JobSearchQuery = z.infer<typeof jobSearchQuerySchema>;
export type ApplyJobInput = z.infer<typeof applyJobSchema>;

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface UserSummary {
  id: string;
  uid?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  accountStatus?: AccountStatus;
  isVerified: boolean;
  isActive: boolean;
  profileImage?: string;
  location: LocationDTO;
  createdAt: string;
}

export interface ApplicationStatusHistoryEntry {
  status: ApplicationStatus;
  changedAt: string;
  changedBy: string;
  note?: string;
}

export interface JobDTO {
  id: string;
  employerId: string;
  title: string;
  description: string;
  category: string;
  subcategory?: string;
  skills: string[];
  salary: {
    min: number;
    max?: number;
    currency: string;
  };
  salaryType: SalaryType;
  jobType: JobType;
  employmentType?: EmploymentType;
  paymentFrequency?: PaymentFrequency;
  workingDays?: string[];
  vacancies: number;
  requiredWorkers?: number;
  acceptedWorkers?: number;
  matchingMode?: MatchingMode;
  experienceRequired: string;
  educationRequired: string;
  location: LocationDTO;
  workMode: WorkMode;
  jobDate?: string;
  jobEndDate?: string;
  startTime?: string;
  endTime?: string;
  deadline: string;
  status: JobStatus;
  images: string[];
  imageItems?: Array<{
    url: string;
    key?: string;
    isCover?: boolean;
    description?: string;
    width?: number;
    height?: number;
    mimeType?: string;
    sizeBytes?: number;
  }>;
  schemaVersion?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDTO {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  subcategories?: string[];
  isActive?: boolean;
  sortOrder?: number;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken?: string;
  user: UserSummary;
}

export type DomainTypesBundle = {
  role: UserRole;
  accountStatus: AccountStatus;
  matchingMode: MatchingMode;
  jobType: JobType;
  jobStatus: JobStatus;
  workMode: WorkMode;
  salaryType: SalaryType;
  applicationStatus: ApplicationStatus;
  employerType: EmployerType;
  verificationStatus: VerificationStatus;
  attendanceStatus: AttendanceStatus;
  paymentStatus: PaymentStatus;
  notificationType: NotificationType;
  reportStatus: ReportStatus;
  reportReason: ReportReason;
};
