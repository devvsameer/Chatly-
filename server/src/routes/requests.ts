import { Router } from 'express'
import { Types } from 'mongoose'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { publicUser } from '../lib/dto.js'
import { findChatForPair, getChatDto, getUserMap, pairKey } from '../lib/chats.js'
import { emitToUser, emitToUsers } from '../socket/io.js'
import { validate } from '../middleware/validate.js'
import { sendRequestSchema } from '../lib/validation.js'
import { Chat, type IChat } from '../models/Chat.js'
import { FriendRequest } from '../models/FriendRequest.js'
import { User } from '../models/User.js'

export const requestsRouter = Router()

requestsRouter.post(
  '/',
  validate(sendRequestSchema),
  asyncHandler(async (req, res) => {
    const me = req.user!
    const { username } = sendRequestSchema.parse(req.body)
    const meId = String(me._id)

    if (username === me.usernameLower) {
      throw new AppError(400, 'SELF', 'You cannot add yourself')
    }

    const target = await User.findOne({ usernameLower: username }).lean()
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'No user with that username')
    const targetId = String(target._id)

    if (await findChatForPair(meId, targetId)) {
      throw new AppError(409, 'ALREADY_FRIENDS', 'You are already chatting with this person')
    }

    const pending = await FriendRequest.findOne({
      $or: [
        { from: me._id, to: target._id },
        { from: target._id, to: me._id },
      ],
      status: 'pending',
    })
    if (pending) {
      if (String(pending.from) === targetId) {
        throw new AppError(
          409,
          'INCOMING_PENDING',
          'This person already sent you a request — check your requests',
        )
      }
      throw new AppError(409, 'PENDING', 'You already sent a request to this person')
    }

    // A previous declined request blocks the unique (from,to) index, so reuse it.
    const request = await FriendRequest.findOneAndUpdate(
      { from: me._id, to: target._id },
      { $set: { status: 'pending' } },
      { upsert: true, new: true },
    )
    await FriendRequest.deleteMany({
      from: target._id,
      to: me._id,
      status: 'declined',
    })

    const dto = {
      id: String(request._id),
      from: publicUser(me),
      createdAt: new Date(request.createdAt).toISOString(),
    }
    emitToUser(targetId, 'request:new', dto)

    res.status(201).json({ request: dto })
  }),
)

requestsRouter.get(
  '/incoming',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const requests = await FriendRequest.find({ to: me._id, status: 'pending' })
      .sort({ createdAt: -1 })
      .lean()
    const userMap = await getUserMap(requests.map((request) => String(request.from)))
    res.json({
      requests: requests.map((request) => ({
        id: String(request._id),
        from:
          userMap.get(String(request.from)) ?? {
            id: String(request.from),
            username: 'unknown',
            displayName: 'Unknown',
            avatarUrl: null,
          },
        createdAt: new Date(request.createdAt).toISOString(),
      })),
    })
  }),
)

async function respondToRequest(
  requestId: string,
  userId: string,
  status: 'accepted' | 'declined',
): Promise<{ chat: IChat | null; fromId: string; toId: string } | null> {
  if (!Types.ObjectId.isValid(requestId)) return null
  const request = await FriendRequest.findOne({
    _id: requestId,
    to: userId,
    status: 'pending',
  })
  if (!request) return null

  request.status = status
  await request.save()
  return { chat: null, fromId: String(request.from), toId: String(request.to) }
}

requestsRouter.post(
  '/:id/accept',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const request = await FriendRequest.findOne({
      _id: req.params.id,
      to: me._id,
      status: 'pending',
    })
    if (!request) throw new AppError(404, 'NOT_FOUND', 'Request not found')

    request.status = 'accepted'
    await request.save()

    const fromId = String(request.from)
    const toId = String(request.to)
    const chat = await Chat.findOneAndUpdate(
      { pairKey: pairKey(fromId, toId) },
      { $setOnInsert: { members: [request.from, request.to], lastActivityAt: new Date() } },
      { upsert: true, new: true, lean: true },
    )
    if (!chat) throw new AppError(500, 'CHAT_FAILED', 'Could not create the chat')

    for (const memberId of [fromId, toId]) {
      const dto = await getChatDto(chat, memberId)
      emitToUser(memberId, 'request:accepted', {
        requestId: String(request._id),
        chat: dto,
      })
    }

    const dto = await getChatDto(chat, String(me._id))
    res.json({ chat: dto })
  }),
)

requestsRouter.post(
  '/:id/decline',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const result = await respondToRequest(req.params.id, String(me._id), 'declined')
    if (!result) throw new AppError(404, 'NOT_FOUND', 'Request not found')
    emitToUsers([result.fromId], 'request:declined', { requestId: req.params.id })
    res.json({ ok: true })
  }),
)
