import { Schema, model, Document, Types } from 'mongoose';

export interface IBlockedUser extends Document {
  blockerId: Types.ObjectId;
  blockedId: Types.ObjectId;
  reason?: string;
  createdAt: Date;
}

const blockedUserSchema = new Schema<IBlockedUser>(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    blockedId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

blockedUserSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });

export const BlockedUser = model<IBlockedUser>('BlockedUser', blockedUserSchema);
