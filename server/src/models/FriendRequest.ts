import { model, Schema, type Types } from 'mongoose'

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined'

export interface IFriendRequest {
  _id: Types.ObjectId
  from: Types.ObjectId
  to: Types.ObjectId
  status: FriendRequestStatus
  createdAt: Date
  updatedAt: Date
}

const friendRequestSchema = new Schema<IFriendRequest>(
  {
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    to: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
      required: true,
    },
  },
  { timestamps: true },
)

friendRequestSchema.index({ from: 1, to: 1 }, { unique: true })
friendRequestSchema.index({ to: 1, status: 1, createdAt: -1 })

export const FriendRequest = model<IFriendRequest>('FriendRequest', friendRequestSchema)
