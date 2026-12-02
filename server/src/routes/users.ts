import { Router } from 'express'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { publicUser } from '../lib/dto.js'
import { findChatForPair } from '../lib/chats.js'
import { usernameSchema } from '../lib/validation.js'
import { FriendRequest } from '../models/FriendRequest.js'
import { User } from '../models/User.js'

export const usersRouter = Router()

usersRouter.get(
  '/search',
  asyncHandler(async (req, res) => {
    const parsed = usernameSchema.safeParse(req.query.username)
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION', 'Enter a username to search for')
    }
    const me = req.user!
    const found = await User.findOne({ usernameLower: parsed.data }).lean()
    if (!found) throw new AppError(404, 'USER_NOT_FOUND', 'No user with that username')
    if (String(found._id) === String(me._id)) {
      throw new AppError(400, 'SELF', 'That is your own username')
    }
    res.json({ user: publicUser(found) })
  }),
)

usersRouter.get(
  '/:username',
  asyncHandler(async (req, res) => {
    const parsed = usernameSchema.safeParse(req.params.username)
    if (!parsed.success) {
      throw new AppError(404, 'USER_NOT_FOUND', 'No user with that username')
    }

    const me = req.user!
    const target = await User.findOne({ usernameLower: parsed.data }).lean()
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'No user with that username')

    const profile = {
      ...publicUser(target),
      createdAt: new Date(target.createdAt).toISOString(),
    }

    if (String(target._id) === String(me._id)) {
      res.json({
        profile,
        relationship: { status: 'self', chatId: null, requestId: null },
      })
      return
    }

    const chat = await findChatForPair(String(me._id), String(target._id))
    if (chat) {
      res.json({
        profile,
        relationship: { status: 'friends', chatId: String(chat._id), requestId: null },
      })
      return
    }

    const incoming = await FriendRequest.findOne({
      from: target._id,
      to: me._id,
      status: 'pending',
    }).lean()
    if (incoming) {
      res.json({
        profile,
        relationship: {
          status: 'incoming',
          chatId: null,
          requestId: String(incoming._id),
        },
      })
      return
    }

    const outgoing = await FriendRequest.findOne({
      from: me._id,
      to: target._id,
      status: 'pending',
    }).lean()
    if (outgoing) {
      res.json({
        profile,
        relationship: {
          status: 'outgoing',
          chatId: null,
          requestId: String(outgoing._id),
        },
      })
      return
    }

    res.json({
      profile,
      relationship: { status: 'none', chatId: null, requestId: null },
    })
  }),
)
