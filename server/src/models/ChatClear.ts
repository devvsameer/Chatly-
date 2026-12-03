import { model, Schema, type Types } from 'mongoose'

export interface IChatClear {
  _id: Types.ObjectId
  chat: Types.ObjectId
  user: Types.ObjectId
  clearedAt: Date
  createdAt: Date
  updatedAt: Date
}

/**
 * Per-user "delete chat" marker. The chat and messages stay for the other
 * member; this user only sees messages created after clearedAt.
 */
const chatClearSchema = new Schema<IChatClear>(
  {
    chat: { type: Schema.Types.ObjectId, ref: 'Chat', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clearedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

chatClearSchema.index({ chat: 1, user: 1 }, { unique: true })
chatClearSchema.index({ user: 1 })

export const ChatClear = model<IChatClear>('ChatClear', chatClearSchema)
