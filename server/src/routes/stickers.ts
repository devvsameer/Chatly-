import { Router } from 'express'
import multer from 'multer'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { uploadImage } from '../lib/cloudinary.js'
import { Sticker } from '../models/Sticker.js'

export const stickersRouter = Router()

const MAX_STICKERS = 100
const MAX_STICKER_BYTES = 500 * 1024

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_STICKER_BYTES, files: 1 },
})

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

stickersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const stickers = await Sticker.find({ owner: req.user!._id }).sort({ createdAt: -1 }).lean()
    res.json({
      stickers: stickers.map((sticker) => ({
        id: String(sticker._id),
        url: sticker.url,
        mime: sticker.mime,
        createdAt: new Date(sticker.createdAt).toISOString(),
      })),
    })
  }),
)

stickersRouter.post(
  '/',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const me = req.user!
    if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose an image to upload')
    if (!ALLOWED_MIME.has(req.file.mimetype)) {
      throw new AppError(400, 'UNSUPPORTED_TYPE', 'Stickers must be JPEG, PNG, WEBP or GIF')
    }
    if (req.file.size > MAX_STICKER_BYTES) {
      throw new AppError(413, 'FILE_TOO_LARGE', 'Stickers must be 500 KB or smaller')
    }

    const count = await Sticker.countDocuments({ owner: me._id })
    if (count >= MAX_STICKERS) {
      throw new AppError(400, 'STICKER_LIMIT', `You can have at most ${MAX_STICKERS} stickers`)
    }

    const url = await uploadImage(req.file.buffer, 'stickers', req.file.mimetype)
    const sticker = await Sticker.create({
      owner: me._id,
      url,
      mime: req.file.mimetype,
    })

    res.status(201).json({
      sticker: {
        id: String(sticker._id),
        url: sticker.url,
        mime: sticker.mime,
        createdAt: new Date(sticker.createdAt).toISOString(),
      },
    })
  }),
)

stickersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const deleted = await Sticker.findOneAndDelete({
      _id: req.params.id,
      owner: req.user!._id,
    })
    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Sticker not found')
    res.json({ ok: true })
  }),
)
