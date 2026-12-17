import { Schema, model, Document } from 'mongoose';
import { USER_ROLES, UserRole, LocationDTO } from '@workconnect/shared';
import { locationSubSchema, locationNormalizedSubSchema } from '../utils/location';

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  isVerified: boolean;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  profileImage?: string;
  location: LocationDTO;
  locationNormalized: LocationDTO;
  emailVerificationTokenHash?: string;
  emailVerificationExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    profileImage: { type: String, trim: true },
    location: { type: locationSubSchema, required: true },
    locationNormalized: { type: locationNormalizedSubSchema, required: true },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1, isDeleted: 1 });
userSchema.index({
  'locationNormalized.state': 1,
  'locationNormalized.district': 1,
  'locationNormalized.city': 1,
  'locationNormalized.locality': 1,
});

export const User = model<IUser>('User', userSchema);
