import type { IChat } from '../models/Chat.js'
import { Message } from '../models/Message.js'
import { emitToUsers } from '../socket/io.js'

/**
 * Marks every incoming message in the chat as read and tells the other member.
 * Returns the timestamp used as the read cursor.
 */
export async function markChatRead(chat: IChat, userId: string): Promise<Date> {
  const now = new Date()

  await Message.updateMany(
    { chat: chat._id, sender: { $ne: userId }, status: { $ne: 'read' } },
    { $set: { status: 'read', readAt: now } },
  )
  await Message.updateMany(
    { chat: chat._id, sender: { $ne: userId }, deliveredAt: null },
    { $set: { deliveredAt: now } },
  )

  const others = chat.members.map(String).filter((memberId) => memberId !== userId)
  emitToUsers(others, 'message:status', {
    chatId: String(chat._id),
    status: 'read',
    upTo: now.toISOString(),
  })

  return now
}
