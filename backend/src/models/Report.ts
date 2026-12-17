import { Schema, model, Document, Types } from 'mongoose';
import { REPORT_REASONS, REPORT_STATUSES, ReportReason, ReportStatus } from '@workconnect/shared';

export interface IReport extends Document {
  reporterId: Types.ObjectId;
  reportedUserId?: Types.ObjectId;
  jobId?: Types.ObjectId;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  resolution?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', index: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: REPORT_STATUSES, default: 'open', index: true },
    resolution: { type: String, trim: true, maxlength: 1000 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

export const Report = model<IReport>('Report', reportSchema);
