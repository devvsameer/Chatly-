import { model, Schema, type Types } from 'mongoose'

export interface IProfileVisit {
  _id: Types.ObjectId
  profile: Types.ObjectId
  visitor: Types.ObjectId
  visitedAt: Date
  createdAt: Date
  updatedAt: Date
}

const profileVisitSchema = new Schema<IProfileVisit>(
  {
    profile: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    visitor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    visitedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

profileVisitSchema.index({ profile: 1, visitedAt: -1 })
profileVisitSchema.index({ profile: 1, visitor: 1 }, { unique: true })
// Keep only the last 24 hours of visits. Queries also filter by visitedAt.
profileVisitSchema.index({ visitedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 })

export const ProfileVisit = model<IProfileVisit>('ProfileVisit', profileVisitSchema)
