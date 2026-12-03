import { Router } from 'express'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { buildChatDtos, findMembership, getClearedMap } from '../lib/chats.js'
import { markChatRead } from '../lib/read.js'
import { Chat, type IChat } from '../models/Chat.js'
import { ChatClear } from '../models/ChatClear.js'

export const chatsRouter = Router()

chatsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const chats = await Chat.find({ members: me._id })
      .sort({ lastActivityAt: -1 })
      .limit(200)
      .lean<IChat[]>()
    const clears = await getClearedMap(String(me._id), chats.map((chat) => chat._id))
    const visible = chats.filter((chat) => {
      const clearedAt = clears.get(String(chat._id))
      return !clearedAt || new Date(chat.lastActivityAt).getTime() > clearedAt.getTime()
    })
    res.json({ chats: await buildChatDtos(visible, String(me._id)) })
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

chatsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const chat = await findMembership(req.params.id, String(me._id))
    if (!chat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')

    await ChatClear.findOneAndUpdate(
      { chat: chat._id, user: me._id },
      { $set: { clearedAt: new Date() } },
      { upsert: true, new: true },
    )
    res.json({ ok: true })
  }),
)
