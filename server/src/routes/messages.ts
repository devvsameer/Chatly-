import { Router } from 'express'
import { Types, type HydratedDocument } from 'mongoose'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { findMembership, toMessageDtos } from '../lib/chats.js'
import { messageDto, publicUser, type PublicUserDto } from '../lib/dto.js'
import { MESSAGE_DELETE_WINDOW_MS, MESSAGE_EDIT_WINDOW_MS } from '../lib/messageWindows.js'
import { emitToUsers } from '../socket/io.js'
import { validate } from '../middleware/validate.js'
import { editMessageSchema, messagePageQuerySchema } from '../lib/validation.js'
import type { IChat } from '../models/Chat.js'
import { Message, type IMessage } from '../models/Message.js'

/** Mounted at /api/chats/:chatId/messages (mergeParams). */
export const messagesRouter = Router({ mergeParams: true })

async function findOwnMessage(
  chatId: string,
  messageId: string,
  userId: string,
): Promise<{ chat: IChat; message: HydratedDocument<IMessage> }> {
  const chat = await findMembership(chatId, userId)
  if (!chat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')
  if (!Types.ObjectId.isValid(messageId)) {
    throw new AppError(404, 'NOT_FOUND', 'Message not found')
  }

  const message = await Message.findOne({ _id: messageId, chat: chat._id })
  if (!message) throw new AppError(404, 'NOT_FOUND', 'Message not found')
  if (String(message.sender) !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only change your own messages')
  }

  return { chat, message }
}

function emitMessageUpdate(
  chat: IChat,
  message: HydratedDocument<IMessage>,
  sender: PublicUserDto,
): void {
  emitToUsers(chat.members.map(String), 'message:updated', messageDto(message, sender))
}

messagesRouter.get(
  '/',
  validate(messagePageQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const me = req.user!
    const { chatId } = req.params
    const { before, limit } = messagePageQuerySchema.parse(req.query)

    const chat = await findMembership(chatId, String(me._id))
    if (!chat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')

    const filter: Record<string, unknown> = { chat: chat._id }
    if (before) filter.createdAt = { $lt: new Date(before) }

    const rows = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean<IMessage[]>()

    const hasMore = rows.length > limit
    const page = rows.slice(0, limit).reverse()
    const messages = await toMessageDtos(page)

    res.json({
      messages,
      hasMore,
      nextBefore: hasMore && page.length > 0 ? new Date(page[0].createdAt).toISOString() : null,
    })
  }),
)

messagesRouter.patch(
  '/:messageId',
  validate(editMessageSchema),
  asyncHandler(async (req, res) => {
    const me = req.user!
    const { text } = editMessageSchema.parse(req.body)
    const { chat, message } = await findOwnMessage(
      req.params.chatId,
      req.params.messageId,
      String(me._id),
    )

    if (message.deletedAt) {
      throw new AppError(409, 'MESSAGE_DELETED', 'This message was deleted')
    }
    if (message.type !== 'text') {
      throw new AppError(400, 'NOT_EDITABLE', 'Only text messages can be edited')
    }
    if (Date.now() - new Date(message.createdAt).getTime() > MESSAGE_EDIT_WINDOW_MS) {
      throw new AppError(403, 'EDIT_EXPIRED', 'Messages can only be edited for 5 minutes')
    }

    message.text = text
    message.editedAt = new Date()
    await message.save()

    const dto = messageDto(message, publicUser(me))
    emitMessageUpdate(chat, message, publicUser(me))
    res.json({ message: dto })
  }),
)

messagesRouter.delete(
  '/:messageId',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const { chat, message } = await findOwnMessage(
      req.params.chatId,
      req.params.messageId,
      String(me._id),
    )

    if (!message.deletedAt) {
      if (Date.now() - new Date(message.createdAt).getTime() > MESSAGE_DELETE_WINDOW_MS) {
        throw new AppError(403, 'DELETE_EXPIRED', 'Messages can only be deleted for 24 hours')
      }
      message.deletedAt = new Date()
      message.text = null
      message.mediaUrl = null
      await message.save()
      emitMessageUpdate(chat, message, publicUser(me))
    }

    res.json({ message: messageDto(message, publicUser(me)) })
  }),
)
