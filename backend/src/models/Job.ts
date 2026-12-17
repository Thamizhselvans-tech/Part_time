import { Schema, model, Document, Types } from 'mongoose';
import {
  JOB_STATUSES,
  JOB_TYPES,
  JobStatus,
  JobType,
  LocationDTO,
  SALARY_TYPES,
  SalaryType,
  WORK_MODES,
  WorkMode,
} from '@workconnect/shared';
import { locationSubSchema, locationNormalizedSubSchema } from '../utils/location';

export interface IJob extends Document {
  employerId: Types.ObjectId;
  title: string;
  description: string;
  category: string;
  skills: string[];
  salary: {
    min: number;
    max?: number;
    currency: string;
  };
  salaryType: SalaryType;
  jobType: JobType;
  vacancies: number;
  experienceRequired: string;
  educationRequired: string;
  location: LocationDTO;
  locationNormalized: LocationDTO;
  workMode: WorkMode;
  deadline: Date;
  status: JobStatus;
  images: string[];
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    employerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, required: true, trim: true, index: true },
    skills: [{ type: String, trim: true }],
    salary: {
      min: { type: Number, required: true, min: 0 },
      max: { type: Number, min: 0 },
      currency: { type: String, default: 'INR', trim: true },
    },
    salaryType: { type: String, enum: SALARY_TYPES, required: true },
    jobType: { type: String, enum: JOB_TYPES, required: true, index: true },
    vacancies: { type: Number, default: 1, min: 1 },
    experienceRequired: { type: String, default: 'Any', trim: true },
    educationRequired: { type: String, default: 'Any', trim: true },
    location: { type: locationSubSchema, required: true },
    locationNormalized: { type: locationNormalizedSubSchema, required: true },
    workMode: { type: String, enum: WORK_MODES, default: 'on-site', index: true },
    deadline: { type: Date, required: true, index: true },
    status: { type: String, enum: JOB_STATUSES, default: 'active', index: true },
    images: [{ type: String, trim: true }],
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Text index for keyword search
jobSchema.index({ title: 'text', description: 'text', skills: 'text' });

// Compound index on normalized location + status + createdAt for fast hyperlocal ranking
jobSchema.index({
  'locationNormalized.country': 1,
  'locationNormalized.state': 1,
  'locationNormalized.district': 1,
  'locationNormalized.city': 1,
  'locationNormalized.locality': 1,
  'locationNormalized.pincode': 1,
  status: 1,
  createdAt: -1,
});

export const Job = model<IJob>('Job', jobSchema);
