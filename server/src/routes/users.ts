import { Router } from 'express'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { publicUser } from '../lib/dto.js'
import { findChatForPair, getUserMap } from '../lib/chats.js'
import { usernameSchema } from '../lib/validation.js'
import { emitToUsers } from '../socket/io.js'
import { Chat } from '../models/Chat.js'
import { ChatClear } from '../models/ChatClear.js'
import { FriendRequest } from '../models/FriendRequest.js'
import { Message } from '../models/Message.js'
import { ProfileVisit } from '../models/ProfileVisit.js'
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
  '/me/visitors',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const visits = await ProfileVisit.find({
      profile: me._id,
      visitedAt: { $gte: since },
    })
      .sort({ visitedAt: -1 })
      .limit(50)
      .lean()
    const userMap = await getUserMap(visits.map((visit) => String(visit.visitor)))

    res.json({
      visitors: visits.map((visit) => ({
        user:
          userMap.get(String(visit.visitor)) ?? {
            id: String(visit.visitor),
            username: 'unknown',
            displayName: 'Unknown',
            avatarUrl: null,
          },
        visitedAt: new Date(visit.visitedAt).toISOString(),
      })),
    })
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

    await ProfileVisit.findOneAndUpdate(
      { profile: target._id, visitor: me._id },
      { $set: { visitedAt: new Date() } },
      { upsert: true },
    )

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

usersRouter.delete(
  '/:username/friend',
  asyncHandler(async (req, res) => {
    const parsed = usernameSchema.safeParse(req.params.username)
    if (!parsed.success) throw new AppError(404, 'USER_NOT_FOUND', 'No user with that username')
    const me = req.user!
    if (parsed.data === me.usernameLower) {
      throw new AppError(400, 'SELF', 'You cannot unfriend yourself')
    }

    const target = await User.findOne({ usernameLower: parsed.data }).lean()
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'No user with that username')

    const chat = await findChatForPair(String(me._id), String(target._id))
    if (!chat) throw new AppError(404, 'NOT_FRIENDS', 'You are not friends with this person')

    await Promise.all([
      Message.deleteMany({ chat: chat._id }),
      Chat.deleteOne({ _id: chat._id }),
      ChatClear.deleteMany({ chat: chat._id }),
      FriendRequest.deleteMany({
        $or: [
          { from: me._id, to: target._id },
          { from: target._id, to: me._id },
        ],
      }),
    ])

    emitToUsers([String(target._id), String(me._id)], 'friend:removed', {
      userId: String(me._id),
      chatId: String(chat._id),
    })
    res.json({ ok: true })
  }),
)
