import { z } from 'zod';
import {
  ACCOUNT_STATUSES,
  APPLICATION_STATUSES,
  ATTENDANCE_STATUSES,
  EMPLOYER_STATUS_TRANSITIONS,
  EMPLOYER_TYPES,
  EMPLOYMENT_TYPES,
  JOB_TYPES,
  MATCHING_MODES,
  PAYMENT_FREQUENCIES,
  PAYMENT_STATUSES,
  PUBLIC_REGISTER_ROLES,
  REPORT_REASONS,
  REPORT_STATUSES,
  SALARY_TYPES,
  WORK_MODES,
} from './enums';

const trimmedString = (min = 1, max = 200) => z.string().trim().min(min).max(max);

export const locationSchema = z.object({
  country: z.string().trim().min(1).max(100).default('India'),
  state: trimmedString(1, 100),
  district: trimmedString(1, 100),
  taluk: trimmedString(1, 100).optional(),
  city: trimmedString(1, 100).optional(),
  area: trimmedString(1, 150).optional(),
  locality: trimmedString(1, 150).optional(),
  pincode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9\-\s]{3,12}$/, 'Invalid pincode/postal code'),
});

export const partialLocationSchema = locationSchema.partial();

export const registerSchema = z.object({
  name: trimmedString(2, 100),
  email: z.string().trim().toLowerCase().email('Invalid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{7,15}$/, 'Invalid phone number'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  role: z.enum(PUBLIC_REGISTER_ROLES),
  location: locationSchema,
  companyName: trimmedString(2, 150).optional(),
  employerType: z.enum(EMPLOYER_TYPES).optional(),
});

export const firebaseProvisionSchema = z.object({
  fullName: trimmedString(2, 100),
  phoneNumber: z.string().trim().regex(/^\+?[0-9]{7,15}$/, 'Invalid phone number').optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  role: z.enum(PUBLIC_REGISTER_ROLES),
  location: locationSchema,
  businessName: trimmedString(2, 150).optional(),
  businessType: z.enum(EMPLOYER_TYPES).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(1, 'Verification token is required'),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const updateUserSchema = z.object({
  name: trimmedString(2, 100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{7,15}$/, 'Invalid phone number')
    .optional(),
  location: locationSchema.optional(),
});

export const workerProfileSchema = z.object({
  headline: trimmedString(2, 160).optional(),
  skills: z.array(trimmedString(1, 60)).max(50).default([]),
  jobCategories: z.array(trimmedString(1, 80)).max(20).default([]),
  education: z
    .array(
      z.object({
        institution: trimmedString(1, 150),
        degree: trimmedString(1, 120),
        fieldOfStudy: trimmedString(1, 120).optional(),
        startYear: z.number().int().min(1950).max(2100).optional(),
        endYear: z.number().int().min(1950).max(2100).optional(),
      })
    )
    .max(20)
    .default([]),
  experience: z
    .array(
      z.object({
        title: trimmedString(1, 120),
        company: trimmedString(1, 150),
        duration: trimmedString(1, 80).optional(),
        description: z.string().trim().max(1000).optional(),
      })
    )
    .max(20)
    .default([]),
  preferredJobTypes: z.array(z.enum(JOB_TYPES)).max(8).default([]),
  expectedSalary: z
    .object({
      amount: z.number().min(0).max(100000000),
      salaryType: z.enum(SALARY_TYPES).default('monthly'),
      currency: z.string().trim().min(1).max(10).default('INR'),
    })
    .optional(),
  isAvailable: z.boolean().default(true),
  preferredLocations: z.array(trimmedString(1, 150)).max(20).default([]),
  preferredDays: z.array(trimmedString(1, 20)).max(7).default([]),
  bio: z.string().trim().max(2000).optional(),
  availability: z.string().trim().max(200).optional(),
  languages: z.array(trimmedString(1, 50)).max(20).default([]),
  verifiedPhoneNumber: z.string().trim().regex(/^\+?[0-9]{7,15}$/).optional(),
  whatsappConsent: z.boolean().default(false),
});

export const employerProfileSchema = z.object({
  companyName: trimmedString(2, 150),
  employerType: z.enum(EMPLOYER_TYPES).default('small-business'),
  description: z.string().trim().max(3000).optional(),
  industry: trimmedString(1, 100).optional(),
  website: z
    .string()
    .trim()
    .url('Invalid website URL')
    .or(z.literal(''))
    .optional(),
  businessAddress: z.string().trim().max(500).optional(),
  businessPhone: z.string().trim().regex(/^\+?[0-9]{7,15}$/).optional(),
  whatsappNumber: z.string().trim().regex(/^\+?[0-9]{7,15}$/).optional(),
  whatsappConsent: z.boolean().default(false),
  location: locationSchema.optional(),
});

export const createJobSchema = z.object({
  title: trimmedString(3, 150),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  category: trimmedString(2, 100),
  subcategory: z.string().trim().max(100).optional(),
  skills: z.array(trimmedString(1, 60)).max(30).default([]),
  salary: z.object({
    min: z.number().min(0).max(100000000),
    max: z.number().min(0).max(100000000).optional(),
    currency: z.string().trim().min(1).max(10).default('INR'),
  }),
  salaryType: z.enum(SALARY_TYPES),
  jobType: z.enum(JOB_TYPES),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  paymentFrequency: z.enum(PAYMENT_FREQUENCIES).optional(),
  workingDays: z.array(z.string().trim().max(20)).max(7).optional(),
  vacancies: z.number().int().min(1).max(1000).default(1),
  requiredWorkers: z.number().int().min(1).max(1000).optional(),
  experienceRequired: z.string().trim().max(120).default('Any'),
  educationRequired: z.string().trim().max(120).default('Any'),
  location: locationSchema,
  matchingMode: z.enum(MATCHING_MODES).default('area'),
  workMode: z.enum(WORK_MODES).default('on-site'),
  jobDate: z.string().trim().max(40).optional(),
  jobEndDate: z.string().trim().max(40).optional(),
  startTime: z.string().trim().max(20).optional(),
  endTime: z.string().trim().max(20).optional(),
  deadline: z.coerce.date(),
  status: z.enum(['draft', 'open', 'active']).default('open'),
  images: z.array(z.string().trim().max(500)).max(5).default([]),
  imageItems: z
    .array(
      z.object({
        url: z.string().trim().max(1000),
        key: z.string().trim().max(500).optional(),
        isCover: z.boolean().optional(),
        description: z.string().trim().max(250).optional(),
        width: z.number().int().positive().optional(),
        height: z.number().int().positive().optional(),
        mimeType: z.string().trim().max(60).optional(),
        sizeBytes: z.number().int().nonnegative().optional(),
      })
    )
    .max(5)
    .optional(),
  schemaVersion: z.number().int().min(1).optional(),
});

export const updateJobSchema = createJobSchema.partial().extend({
  status: z.enum(['draft', 'open', 'active', 'closed', 'cancelled', 'completed']).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const jobSearchQuerySchema = paginationQuerySchema.extend({
  keyword: z.string().trim().max(150).optional(),
  category: z.string().trim().max(100).optional(),
  subcategory: z.string().trim().max(100).optional(),
  jobType: z.enum(JOB_TYPES).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  workMode: z.enum(WORK_MODES).optional(),
  salaryMin: z.coerce.number().min(0).optional(),
  salaryMax: z.coerce.number().min(0).optional(),
  experience: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  taluk: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  area: z.string().trim().max(150).optional(),
  locality: z.string().trim().max(150).optional(),
  pincode: z.string().trim().max(12).optional(),
  matchingMode: z.enum(MATCHING_MODES).optional(),
  sort: z.enum(['relevance', 'newest', 'salary_desc', 'salary_asc']).default('relevance'),
});

export const applyJobSchema = z.object({
  coverMessage: z.string().trim().max(2000).optional(),
  resumeUrl: z.string().trim().max(500).optional(),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum(EMPLOYER_STATUS_TRANSITIONS as unknown as [string, ...string[]]),
  note: z.string().trim().max(500).optional(),
});

export const applicationListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(APPLICATION_STATUSES).optional(),
  jobId: z.string().trim().optional(),
});

export const createConversationSchema = z.object({
  recipientId: z.string().trim().min(1, 'Recipient ID is required'),
});

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(3000),
});

export const createReportSchema = z
  .object({
    reportedUserId: z.string().trim().optional(),
    jobId: z.string().trim().optional(),
    reason: z.enum(REPORT_REASONS),
    description: z.string().trim().min(5, 'Please provide details').max(2000),
  })
  .refine((data) => Boolean(data.reportedUserId || data.jobId), {
    message: 'Either reportedUserId or jobId must be provided',
  });

export const adminUpdateReportSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  resolution: z.string().trim().max(1000).optional(),
});

export const adminSuspendUserSchema = z.object({
  isActive: z.boolean().optional(),
  accountStatus: z.enum(ACCOUNT_STATUSES).optional(),
  reason: z.string().trim().min(3).max(500),
});

export const adminRemoveJobSchema = z.object({
  status: z.enum(['removed', 'cancelled', 'open', 'active']),
  reason: z.string().trim().min(3).max(500),
});

export const pushTokenSchema = z.object({
  token: z.string().trim().min(1, 'Push token is required').max(300),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
});

export const blockUserSchema = z.object({
  blockedUserId: z.string().trim().min(1, 'User ID is required'),
  reason: z.string().trim().max(300).optional(),
});

export const markAttendanceSchema = z.object({
  jobId: z.string().trim().min(1),
  workerId: z.string().trim().min(1),
  status: z.enum(ATTENDANCE_STATUSES),
  notes: z.string().trim().max(500).optional(),
});

export const createTransactionSchema = z.object({
  jobId: z.string().trim().min(1),
  workerId: z.string().trim().min(1),
  amount: z.number().min(0),
  currency: z.string().trim().default('INR'),
  paymentStatus: z.enum(PAYMENT_STATUSES).default('pending'),
  notes: z.string().trim().max(500).optional(),
});

export const createReviewSchema = z.object({
  targetUserId: z.string().trim().min(1),
  jobId: z.string().trim().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});
