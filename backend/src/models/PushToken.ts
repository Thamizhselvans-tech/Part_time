import { Schema, model, Document, Types } from 'mongoose';

export interface IPushToken extends Document {
  userId: Types.ObjectId;
  token: string;
  platform: 'android' | 'ios' | 'web';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const pushTokenSchema = new Schema<IPushToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true, trim: true },
    platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const PushToken = model<IPushToken>('PushToken', pushTokenSchema);
