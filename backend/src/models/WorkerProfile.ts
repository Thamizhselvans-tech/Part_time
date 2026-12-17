import { Schema, model, Document, Types } from 'mongoose';
import { JOB_TYPES, JobType, SALARY_TYPES, SalaryType } from '@workconnect/shared';

export interface IWorkerProfile extends Document {
  userId: Types.ObjectId;
  headline?: string;
  skills: string[];
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy?: string;
    startYear?: number;
    endYear?: number;
  }>;
  experience: Array<{
    title: string;
    company: string;
    duration?: string;
    description?: string;
  }>;
  preferredJobTypes: JobType[];
  expectedSalary?: {
    amount: number;
    salaryType: SalaryType;
    currency: string;
  };
  resumeUrl?: string;
  resumeKey?: string;
  bio?: string;
  availability?: string;
  languages: string[];
  createdAt: Date;
  updatedAt: Date;
}

const workerProfileSchema = new Schema<IWorkerProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, trim: true, maxlength: 160 },
    skills: [{ type: String, trim: true }],
    education: [
      {
        institution: { type: String, required: true, trim: true },
        degree: { type: String, required: true, trim: true },
        fieldOfStudy: { type: String, trim: true },
        startYear: { type: Number },
        endYear: { type: Number },
      },
    ],
    experience: [
      {
        title: { type: String, required: true, trim: true },
        company: { type: String, required: true, trim: true },
        duration: { type: String, trim: true },
        description: { type: String, trim: true },
      },
    ],
    preferredJobTypes: [{ type: String, enum: JOB_TYPES }],
    expectedSalary: {
      amount: { type: Number, min: 0 },
      salaryType: { type: String, enum: SALARY_TYPES, default: 'monthly' },
      currency: { type: String, default: 'INR' },
    },
    resumeUrl: { type: String, trim: true },
    resumeKey: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 2000 },
    availability: { type: String, trim: true, maxlength: 200 },
    languages: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

export const WorkerProfile = model<IWorkerProfile>('WorkerProfile', workerProfileSchema);
