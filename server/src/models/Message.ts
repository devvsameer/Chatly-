import { model, Schema, type Types } from 'mongoose'

export type MessageType = 'text' | 'image' | 'gif' | 'sticker'
export type MessageStatus = 'sent' | 'delivered' | 'read'

export interface IMessage {
  _id: Types.ObjectId
  chat: Types.ObjectId
  sender: Types.ObjectId
  type: MessageType
  text?: string | null
  mediaUrl?: string | null
  status: MessageStatus
  deliveredAt?: Date | null
  readAt?: Date | null
  editedAt?: Date | null
  deletedAt?: Date | null
  /** Photos that can be opened once for 10 seconds. */
  viewOnce: boolean
  viewedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

const messageSchema = new Schema<IMessage>(
  {
    chat: { type: Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['text', 'image', 'gif', 'sticker'], required: true },
    text: { type: String, default: null, maxlength: 4000 },
    mediaUrl: { type: String, default: null },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read'],
      default: 'sent',
      required: true,
    },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    viewOnce: { type: Boolean, default: false },
    viewedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

messageSchema.index({ chat: 1, createdAt: -1 })
messageSchema.index({ chat: 1, sender: 1, status: 1 })

export const Message = model<IMessage>('Message', messageSchema)
