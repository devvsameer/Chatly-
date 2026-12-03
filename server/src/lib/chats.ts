import { Types } from 'mongoose'
import { Chat, type IChat } from '../models/Chat.js'
import { ChatClear, type IChatClear } from '../models/ChatClear.js'
import { Message, type IMessage } from '../models/Message.js'
import { User } from '../models/User.js'
import { messageDto, publicUser, type ChatDto, type MessageDto, type PublicUserDto } from './dto.js'

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join(':')
}

/** Loads a chat only if the viewer is a member, otherwise null. */
export async function findMembership(
  chatId: string,
  userId: string,
): Promise<IChat | null> {
  if (!Types.ObjectId.isValid(chatId)) return null
  return Chat.findOne({ _id: chatId, members: userId }).lean<IChat>()
}

export async function findChatForPair(
  a: string,
  b: string,
): Promise<IChat | null> {
  return Chat.findOne({ pairKey: pairKey(a, b) }).lean<IChat>()
}

/** When the viewer last deleted this chat, or null if they never did. */
export async function getClearedAt(chatId: string, userId: string): Promise<Date | null> {
  const row = await ChatClear.findOne({ chat: chatId, user: userId }).lean<IChatClear>()
  return row ? new Date(row.clearedAt) : null
}

export async function getClearedMap(
  userId: string,
  chatIds: Types.ObjectId[],
): Promise<Map<string, Date>> {
  if (chatIds.length === 0) return new Map()
  const rows = await ChatClear.find({ user: userId, chat: { $in: chatIds } }).lean<IChatClear[]>()
  return new Map(rows.map((row) => [String(row.chat), new Date(row.clearedAt)]))
}

export async function getUserMap(ids: string[]): Promise<Map<string, PublicUserDto>> {
  if (ids.length === 0) return new Map()
  const users = await User.find({ _id: { $in: ids } }).lean()
  const map = new Map<string, PublicUserDto>()
  for (const user of users) {
    map.set(String(user._id), publicUser(user))
  }
  return map
}

export async function toMessageDtos(messages: IMessage[]): Promise<MessageDto[]> {
  const senderIds = [...new Set(messages.map((message) => String(message.sender)))]
  const users = await User.find({ _id: { $in: senderIds } }).lean()
  const senders = new Map<string, PublicUserDto>()
  for (const user of users) senders.set(String(user._id), publicUser(user))

  return messages.map((message) => {
    const sender =
      senders.get(String(message.sender)) ??
      ({ id: String(message.sender), username: 'unknown', displayName: 'Unknown', avatarUrl: null } as PublicUserDto)
    return messageDto(message, sender)
  })
}

/** Builds full chat summaries (other member, last message, unread count) for a viewer. */
export async function buildChatDtos(
  chats: IChat[],
  viewerId: string,
): Promise<ChatDto[]> {
  if (chats.length === 0) return []

  const memberIds = [...new Set(chats.flatMap((chat) => chat.members.map(String)))]
  const userMap = new Map<string, PublicUserDto>()
  const users = await User.find({ _id: { $in: memberIds } }).lean()
  for (const user of users) userMap.set(String(user._id), publicUser(user))

  const lastIds = chats
    .map((chat) => (chat.lastMessage ? String(chat.lastMessage) : null))
    .filter((id): id is string => Boolean(id))
  const lastMessages = lastIds.length
    ? await Message.find({ _id: { $in: lastIds } }).lean()
    : []
  const lastMap = new Map(lastMessages.map((message) => [String(message._id), message]))

  const clears = await getClearedMap(
    viewerId,
    chats.map((chat) => chat._id),
  )
  const unreadScopes = chats.map((chat) => {
    const clearedAt = clears.get(String(chat._id))
    return clearedAt
      ? { chat: chat._id, createdAt: { $gt: clearedAt } }
      : { chat: chat._id }
  })

  const unreadRows = await Message.aggregate<{ _id: Types.ObjectId; count: number }>([
    {
      $match: {
        $or: unreadScopes,
        sender: { $ne: new Types.ObjectId(viewerId) },
        status: { $ne: 'read' },
        deletedAt: null,
      },
    },
    { $group: { _id: '$chat', count: { $sum: 1 } } },
  ])
  const unreadMap = new Map(unreadRows.map((row) => [String(row._id), row.count]))

  const fallbackUser = (id: string): PublicUserDto =>
    userMap.get(id) ?? { id, username: 'unknown', displayName: 'Unknown', avatarUrl: null }

  return chats.map((chat) => {
    const last = chat.lastMessage ? lastMap.get(String(chat.lastMessage)) : undefined
    return {
      id: String(chat._id),
      members: chat.members.map((member) => fallbackUser(String(member))),
      lastMessage: last
        ? {
            id: String(last._id),
            senderId: String(last.sender),
            type: last.type,
            text: last.text ?? null,
            mediaUrl: last.viewOnce ? null : (last.mediaUrl ?? null),
            deletedAt: last.deletedAt ? new Date(last.deletedAt).toISOString() : null,
            viewOnce: Boolean(last.viewOnce),
            createdAt: new Date(last.createdAt).toISOString(),
          }
        : null,
      lastActivityAt: new Date(chat.lastActivityAt).toISOString(),
      unreadCount: unreadMap.get(String(chat._id)) ?? 0,
    }
  })
}

export async function getChatDto(chat: IChat, viewerId: string): Promise<ChatDto | null> {
  const [dto] = await buildChatDtos([chat], viewerId)
  return dto ?? null
}

/** Ids of users that share an accepted chat with this user. */
export async function getFriendIds(userId: string): Promise<string[]> {
  const chats = await Chat.find({ members: userId }).select('members').lean<IChat[]>()
  const ids = new Set<string>()
  for (const chat of chats) {
    for (const member of chat.members) {
      const id = String(member)
      if (id !== userId) ids.add(id)
    }
  }
  return [...ids]
}
