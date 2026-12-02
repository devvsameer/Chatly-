import { model, Schema, type Types } from 'mongoose'

export interface ISticker {
  _id: Types.ObjectId
  owner: Types.ObjectId
  url: string
  mime: string
  createdAt: Date
  updatedAt: Date
}

const stickerSchema = new Schema<ISticker>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    url: { type: String, required: true },
    mime: { type: String, required: true },
  },
  { timestamps: true },
)

stickerSchema.index({ owner: 1, createdAt: -1 })

export const Sticker = model<ISticker>('Sticker', stickerSchema)
