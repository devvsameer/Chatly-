import { model, Schema, type Types } from 'mongoose'

export interface IChat {
  _id: Types.ObjectId
  members: Types.ObjectId[]
  /** Deterministic sorted member pair, guarantees one chat per pair. */
  pairKey: string
  lastMessage?: Types.ObjectId | null
  lastActivityAt: Date
  createdAt: Date
  updatedAt: Date
}

const chatSchema = new Schema<IChat>(
  {
    members: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      required: true,
      validate: {
        validator: (members: Types.ObjectId[]) => members.length === 2,
        message: 'A chat must have exactly two members',
      },
    },
    pairKey: { type: String, required: true, unique: true, index: true },
    lastMessage: { type: Schema.Types.ObjectId, ref: 'Message', default: null },
    lastActivityAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
)

chatSchema.index({ members: 1, lastActivityAt: -1 })

export const Chat = model<IChat>('Chat', chatSchema)
