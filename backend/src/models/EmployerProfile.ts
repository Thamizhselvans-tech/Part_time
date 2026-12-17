import { Schema, model, Document, Types } from 'mongoose';
import {
  EMPLOYER_TYPES,
  EmployerType,
  LocationDTO,
  VERIFICATION_STATUSES,
  VerificationStatus,
} from '@workconnect/shared';
import { locationSubSchema, locationNormalizedSubSchema } from '../utils/location';

export interface IEmployerProfile extends Document {
  userId: Types.ObjectId;
  companyName: string;
  employerType: EmployerType;
  description?: string;
  industry?: string;
  website?: string;
  location: LocationDTO;
  locationNormalized: LocationDTO;
  verificationStatus: VerificationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const employerProfileSchema = new Schema<IEmployerProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    companyName: { type: String, required: true, trim: true, maxlength: 150 },
    employerType: { type: String, enum: EMPLOYER_TYPES, default: 'small-business' },
    description: { type: String, trim: true, maxlength: 3000 },
    industry: { type: String, trim: true, maxlength: 100 },
    website: { type: String, trim: true },
    location: { type: locationSubSchema, required: true },
    locationNormalized: { type: locationNormalizedSubSchema, required: true },
    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'unverified' },
  },
  { timestamps: true }
);

export const EmployerProfile = model<IEmployerProfile>('EmployerProfile', employerProfileSchema);
