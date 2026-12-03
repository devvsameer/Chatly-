import { Router } from 'express'
import multer from 'multer'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { uploadImage } from '../lib/cloudinary.js'
import { validate } from '../middleware/validate.js'
import { uploadKindSchema } from '../lib/validation.js'

export const uploadRouter = Router()

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const LIMITS: Record<string, number> = {
  avatar: 2 * 1024 * 1024,
  wallpaper: MAX_UPLOAD_BYTES,
  chat: MAX_UPLOAD_BYTES,
  sticker: 1024 * 1024,
}
const FOLDERS = {
  avatar: 'avatars',
  wallpaper: 'wallpapers',
  chat: 'chat',
  sticker: 'stickers',
} as const

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
})

uploadRouter.post(
  '/',
  validate(uploadKindSchema, 'query'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const { kind } = uploadKindSchema.parse(req.query)
    if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose an image to upload')
    if (!ALLOWED_MIME.has(req.file.mimetype)) {
      throw new AppError(400, 'UNSUPPORTED_TYPE', 'Only JPEG, PNG, WEBP and GIF images are allowed')
    }
    if (req.file.size > LIMITS[kind]) {
      const limitMb = Math.round((LIMITS[kind] / (1024 * 1024)) * 10) / 10
      throw new AppError(413, 'FILE_TOO_LARGE', `That image is too large (max ${limitMb} MB)`)
    }

    const url = await uploadImage(req.file.buffer, FOLDERS[kind], req.file.mimetype)
    res.status(201).json({ url })
  }),
)
