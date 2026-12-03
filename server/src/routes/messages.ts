import { Router } from 'express'
import { Types, type HydratedDocument } from 'mongoose'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { findMembership, getClearedAt, toMessageDtos } from '../lib/chats.js'
import { messageDto, publicUser, type PublicUserDto } from '../lib/dto.js'
import { MESSAGE_DELETE_WINDOW_MS, MESSAGE_EDIT_WINDOW_MS } from '../lib/messageWindows.js'
import { emitToUsers } from '../socket/io.js'
import { validate } from '../middleware/validate.js'
import {
  editMessageSchema,
  forwardMessageSchema,
  messagePageQuerySchema,
} from '../lib/validation.js'
import { Chat, type IChat } from '../models/Chat.js'
import { Message, type IMessage } from '../models/Message.js'
import { User } from '../models/User.js'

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

    const clearedAt = await getClearedAt(String(chat._id), String(me._id))
    const filter: Record<string, unknown> = { chat: chat._id }
    const createdAt: Record<string, Date> = {}
    if (clearedAt) createdAt.$gt = clearedAt
    if (before) createdAt.$lt = new Date(before)
    if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt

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

messagesRouter.post(
  '/:messageId/forward',
  validate(forwardMessageSchema),
  asyncHandler(async (req, res) => {
    const me = req.user!
    const { toChatId } = forwardMessageSchema.parse(req.body)
    const meId = String(me._id)

    const sourceChat = await findMembership(req.params.chatId, meId)
    if (!sourceChat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')
    const targetChat = await findMembership(toChatId, meId)
    if (!targetChat) throw new AppError(404, 'NOT_FOUND', 'Destination chat not found')
    if (!Types.ObjectId.isValid(req.params.messageId)) {
      throw new AppError(404, 'NOT_FOUND', 'Message not found')
    }

    const source = await Message.findOne({
      _id: req.params.messageId,
      chat: sourceChat._id,
    }).lean<IMessage>()
    if (!source) throw new AppError(404, 'NOT_FOUND', 'Message not found')
    if (source.deletedAt) {
      throw new AppError(409, 'MESSAGE_DELETED', 'This message was deleted')
    }
    if (source.viewOnce) {
      throw new AppError(400, 'NOT_FORWARDABLE', 'View-once photos cannot be forwarded')
    }

    const forwarded = await Message.create({
      chat: targetChat._id,
      sender: me._id,
      type: source.type,
      text: source.text ?? null,
      mediaUrl: source.mediaUrl ?? null,
      status: 'sent',
      viewOnce: false,
    })

    await Chat.updateOne(
      { _id: targetChat._id },
      { $set: { lastMessage: forwarded._id, lastActivityAt: new Date() } },
    )

    const dto = messageDto(forwarded, publicUser(me))
    emitToUsers(targetChat.members.map(String), 'message:new', dto)
    res.status(201).json({ message: dto })
  }),
)

messagesRouter.post(
  '/:messageId/view',
  asyncHandler(async (req, res) => {
    const me = req.user!
    const meId = String(me._id)
    const chat = await findMembership(req.params.chatId, meId)
    if (!chat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')
    if (!Types.ObjectId.isValid(req.params.messageId)) {
      throw new AppError(404, 'NOT_FOUND', 'Message not found')
    }

    const message = await Message.findOne({
      _id: req.params.messageId,
      chat: chat._id,
    })
    if (!message) throw new AppError(404, 'NOT_FOUND', 'Message not found')
    if (!message.viewOnce) {
      throw new AppError(400, 'NOT_VIEW_ONCE', 'This is not a view-once photo')
    }
    if (String(message.sender) === meId) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot open your own view-once photo')
    }
    if (message.viewedAt || !message.mediaUrl) {
      throw new AppError(409, 'ALREADY_VIEWED', 'This photo has already been viewed')
    }

    const url = message.mediaUrl
    message.viewedAt = new Date()
    message.mediaUrl = null
    await message.save()

    const sender = await User.findById(message.sender).lean()
    if (!sender) throw new AppError(404, 'NOT_FOUND', 'Sender not found')
    const dto = messageDto(message, publicUser(sender))
    emitToUsers(chat.members.map(String), 'message:updated', dto)
    res.json({ url, message: dto })
  }),
)
