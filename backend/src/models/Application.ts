import { Schema, model, Document, Types } from 'mongoose';
import { APPLICATION_STATUSES, ApplicationStatus } from '@workconnect/shared';

export interface IApplicationStatusHistory {
  status: ApplicationStatus;
  changedAt: Date;
  changedBy: Types.ObjectId;
  note?: string;
}

export interface IApplication extends Document {
  workerId: Types.ObjectId;
  employerId: Types.ObjectId;
  jobId: Types.ObjectId;
  coverMessage?: string;
  resumeUrl?: string;
  status: ApplicationStatus;
  statusHistory: IApplicationStatusHistory[];
  appliedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const applicationSchema = new Schema<IApplication>(
  {
    workerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    employerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    coverMessage: { type: String, trim: true, maxlength: 2000 },
    resumeUrl: { type: String, trim: true },
    status: { type: String, enum: APPLICATION_STATUSES, default: 'applied', index: true },
    statusHistory: [
      {
        status: { type: String, enum: APPLICATION_STATUSES, required: true },
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        note: { type: String, trim: true, maxlength: 500 },
      },
    ],
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Unique index preventing duplicate applications per worker and job
applicationSchema.index({ workerId: 1, jobId: 1 }, { unique: true });

export const Application = model<IApplication>('Application', applicationSchema);
