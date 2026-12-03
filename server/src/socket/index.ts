import type { Server as HttpServer } from 'node:http'
import { Types } from 'mongoose'
import { Server } from 'socket.io'
import { config } from '../config.js'
import { AppError } from '../lib/errors.js'
import { messageDto, publicUser, type MessageDto } from '../lib/dto.js'
import { findMembership } from '../lib/chats.js'
import { verifyToken } from '../lib/jwt.js'
import { markChatRead } from '../lib/read.js'
import {
  socketDeliveredSchema,
  socketMessageSchema,
  socketReadSchema,
  socketTypingSchema,
} from '../lib/validation.js'
import { Chat, type IChat } from '../models/Chat.js'
import { Message } from '../models/Message.js'
import { User } from '../models/User.js'
import { emitToUser, emitToUsers, setIO, userRoom } from './io.js'

interface SocketData {
  userId: string
}

type Ack = (response: unknown) => void

function socketError(error: unknown): { error: { code: string; message: string } } {
  if (error instanceof AppError) {
    return { error: { code: error.code, message: error.message } }
  }
  console.error('[socket]', error)
  return { error: { code: 'INTERNAL', message: 'Something went wrong' } }
}

async function markDeliveredForUser(userId: string): Promise<void> {
  const chats = await Chat.find({ members: userId }).select('_id').lean<{ _id: Types.ObjectId }[]>()
  if (chats.length === 0) return

  const pending = await Message.find({
    chat: { $in: chats.map((chat) => chat._id) },
    sender: { $ne: userId },
    status: 'sent',
  })
    .select('_id chat sender')
    .lean<{ _id: Types.ObjectId; chat: Types.ObjectId; sender: Types.ObjectId }[]>()
  if (pending.length === 0) return

  const now = new Date()
  await Message.updateMany(
    { _id: { $in: pending.map((message) => message._id) }, status: 'sent' },
    { $set: { status: 'delivered', deliveredAt: now } },
  )

  const pairs = new Map<string, { chatId: string; senderId: string }>()
  for (const message of pending) {
    const chatId = String(message.chat)
    const senderId = String(message.sender)
    pairs.set(`${chatId}:${senderId}`, { chatId, senderId })
  }
  for (const pair of pairs.values()) {
    emitToUser(pair.senderId, 'message:status', {
      chatId: pair.chatId,
      status: 'delivered',
      upTo: now.toISOString(),
    })
  }
}

async function createMessage(
  userId: string,
  input: {
    chatId: string
    type: 'text' | 'image' | 'gif' | 'sticker'
    text?: string
    mediaUrl?: string
    viewOnce?: boolean
  },
): Promise<{ chat: IChat; dto: MessageDto }> {
  const chat = await findMembership(input.chatId, userId)
  if (!chat) throw new AppError(404, 'NOT_FOUND', 'Chat not found')

  const sender = await User.findById(userId).lean()
  if (!sender) throw new AppError(401, 'UNAUTHORIZED', 'Session expired')

  const isText = input.type === 'text'
  const message = await Message.create({
    chat: chat._id,
    sender: sender._id,
    type: input.type,
    text: isText ? input.text : null,
    mediaUrl: isText ? null : input.mediaUrl,
    status: 'sent',
    viewOnce: input.type === 'image' && input.viewOnce === true,
  })

  await Chat.updateOne(
    { _id: chat._id },
    { $set: { lastMessage: message._id, lastActivityAt: new Date() } },
  )

  return { chat, dto: messageDto(message, publicUser(sender)) }
}

export function initSocket(httpServer: HttpServer): Server {
  const io = new Server<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>(
    httpServer,
    {
      cors: {
        origin: config.clientOrigins,
        credentials: true,
      },
    },
  )

  setIO(io)

  io.use(async (socket, next) => {
    try {
      const auth = socket.handshake.auth as { token?: unknown }
      const token = typeof auth.token === 'string' ? auth.token : null
      if (!token) return next(new Error('UNAUTHORIZED'))

      const userId = verifyToken(token)
      if (!userId || !Types.ObjectId.isValid(userId)) {
        return next(new Error('UNAUTHORIZED'))
      }
      const exists = await User.exists({ _id: userId })
      if (!exists) return next(new Error('UNAUTHORIZED'))

      socket.data.userId = userId
      next()
    } catch {
      next(new Error('UNAUTHORIZED'))
    }
  })

  io.on('connection', (socket) => {
    const userId = socket.data.userId
    socket.join(userRoom(userId))
    void markDeliveredForUser(userId)

    socket.on('message:send', (payload: unknown, ack?: Ack) => {
      void (async () => {
        try {
          const parsed = socketMessageSchema.safeParse(payload)
          if (!parsed.success) {
            ack?.({ error: { code: 'VALIDATION', message: parsed.error.issues[0]?.message ?? 'Invalid message' } })
            return
          }

          const { chatId, type, text, mediaUrl, viewOnce } = parsed.data
          const { chat, dto } = await createMessage(userId, {
            chatId,
            type,
            text,
            mediaUrl,
            viewOnce,
          })

          ack?.({ message: dto, tempId: parsed.data.tempId })

          const otherIds = chat.members.map(String).filter((memberId) => memberId !== userId)
          emitToUsers(otherIds, 'message:new', dto)
          // Keep the sender's other devices in sync.
          socket.to(userRoom(userId)).emit('message:new', dto)
        } catch (error) {
          ack?.(socketError(error))
        }
      })()
    })

    socket.on('message:delivered', (payload: unknown) => {
      void (async () => {
        try {
          const parsed = socketDeliveredSchema.safeParse(payload)
          if (!parsed.success) return

          const message = await Message.findById(parsed.data.messageId)
          if (!message || String(message.sender) === userId || message.status !== 'sent') return

          const chat = await Chat.findOne({
            _id: message.chat,
            members: userId,
          }).lean<IChat>()
          if (!chat) return

          const now = new Date()
          message.status = 'delivered'
          message.deliveredAt = now
          await message.save()

          emitToUser(String(message.sender), 'message:status', {
            chatId: String(message.chat),
            messageId: String(message._id),
            status: 'delivered',
          })
        } catch (error) {
          console.error('[socket] delivered', error)
        }
      })()
    })

    socket.on('message:read', (payload: unknown) => {
      void (async () => {
        try {
          const parsed = socketReadSchema.safeParse(payload)
          if (!parsed.success) return
          const chat = await findMembership(parsed.data.chatId, userId)
          if (!chat) return
          await markChatRead(chat, userId)
        } catch (error) {
          console.error('[socket] read', error)
        }
      })()
    })

    socket.on('typing', (payload: unknown) => {
      void (async () => {
        try {
          const parsed = socketTypingSchema.safeParse(payload)
          if (!parsed.success) return
          const chat = await findMembership(parsed.data.chatId, userId)
          if (!chat) return
          const others = chat.members.map(String).filter((memberId) => memberId !== userId)
          emitToUsers(others, 'typing', {
            chatId: parsed.data.chatId,
            userId,
            isTyping: parsed.data.isTyping,
          })
        } catch {
          // Typing is best-effort only.
        }
      })()
    })
  })

  return io
}
