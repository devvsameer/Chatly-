import { Router } from 'express'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { buildChatDtos, findMembership } from '../lib/chats.js'
import { markChatRead } from '../lib/read.js'
import { Chat, type IChat } from '../models/Chat.js'

export const chatsRouter = Router()

chatsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const chats = await Chat.find({ members: me._id })
      .sort({ lastActivityAt: -1 })
      .limit(200)
      .lean<IChat[]>()
    res.json({ chats: await buildChatDtos(chats, String(me._id)) })
  }),
)

chatsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const chat = await findMembership(req.params.id, String(me._id))
    if (!chat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')
    const upTo = await markChatRead(chat, String(me._id))
    res.json({ ok: true, upTo: upTo.toISOString() })
  }),
)
