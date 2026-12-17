import { Schema, model, Document, Types } from 'mongoose';

export interface IConversation extends Document {
  participants: [Types.ObjectId, Types.ObjectId];
  participantKey: string;
  lastMessage?: {
    content: string;
    senderId: Types.ObjectId;
    sentAt: Date;
  };
  unreadCounts: Map<string, number>;
  createdAt: Date;
  updatedAt: Date;
}

export const makeParticipantKey = (idA: string | Types.ObjectId, idB: string | Types.ObjectId): string => {
  const sorted = [idA.toString(), idB.toString()].sort();
  return `${sorted[0]}_${sorted[1]}`;
};

const conversationSchema = new Schema<IConversation>(
  {
    participants: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User', required: true }],
      validate: {
        validator: (val: Types.ObjectId[]) => val.length === 2,
        message: 'Conversation must have exactly 2 participants',
      },
    },
    participantKey: { type: String, required: true, unique: true },
    lastMessage: {
      content: { type: String, trim: true },
      senderId: { type: Schema.Types.ObjectId, ref: 'User' },
      sentAt: { type: Date },
    },
    unreadCounts: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, updatedAt: -1 });

export const Conversation = model<IConversation>('Conversation', conversationSchema);
