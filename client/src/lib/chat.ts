import type { ChatSummary, LastMessage, PublicUser } from '../api/types'

export function otherMember(chat: ChatSummary, myId: string): PublicUser | null {
  return chat.members.find((member) => member.id !== myId) ?? chat.members[0] ?? null
}

export function previewText(last: LastMessage | null, myId: string): string {
  if (!last) return 'Say hello 👋'
  const prefix = last.senderId === myId ? 'You: ' : ''
  if (last.deletedAt) return `${prefix}Message deleted`
  if (last.viewOnce) return `${prefix}View-once photo`
  switch (last.type) {
    case 'image':
      return `${prefix}📷 Photo`
    case 'gif':
      return `${prefix}GIF`
    case 'sticker':
      return `${prefix}Sticker`
    default:
      return `${prefix}${last.text ?? ''}`
  }
}
