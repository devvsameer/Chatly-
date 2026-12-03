export type AppTheme = 'light' | 'dark' | 'system'
export type MessageType = 'text' | 'image' | 'gif' | 'sticker'
export type MessageStatus = 'sent' | 'delivered' | 'read'
export type RelationshipStatus = 'self' | 'friends' | 'incoming' | 'outgoing' | 'none'

export interface PublicUser {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface Settings {
  appTheme: AppTheme
  chatBg: {
    kind: 'solid' | 'image'
    color: string
    url: string | null
  }
  bubbleColor: string
}

export interface Me extends PublicUser {
  settings: Settings
  createdAt: string
}

export interface Message {
  id: string
  chatId: string
  sender: PublicUser
  type: MessageType
  text: string | null
  mediaUrl: string | null
  status: MessageStatus
  deliveredAt: string | null
  readAt: string | null
  editedAt: string | null
  deletedAt: string | null
  viewOnce: boolean
  viewedAt: string | null
  createdAt: string
  /** Only present on optimistic messages that have not been acknowledged yet. */
  tempId?: string
  failed?: boolean
}

export interface LastMessage {
  id: string
  senderId: string
  type: MessageType
  text: string | null
  mediaUrl: string | null
  deletedAt: string | null
  viewOnce: boolean
  createdAt: string
}

export interface ChatSummary {
  id: string
  members: PublicUser[]
  lastMessage: LastMessage | null
  lastActivityAt: string
  unreadCount: number
}

export interface IncomingRequest {
  id: string
  from: PublicUser
  createdAt: string
}

export interface Sticker {
  id: string
  url: string
  mime: string
  createdAt: string
}

export interface MessagePage {
  messages: Message[]
  hasMore: boolean
  nextBefore: string | null
}

export interface StatusUpdate {
  chatId: string
  status: MessageStatus
  upTo?: string
  messageId?: string
}

export interface ProfileUpdate {
  userId: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface ProfileRelationship {
  status: RelationshipStatus
  chatId: string | null
  requestId: string | null
}

export interface UserProfileResponse {
  profile: PublicUser & { createdAt: string }
  relationship: ProfileRelationship
}

export interface ProfileVisitor {
  user: PublicUser
  visitedAt: string
}

export interface Gif {
  id: string
  title: string
  previewUrl: string
  url: string
}

export const DEFAULT_SETTINGS: Settings = {
  appTheme: 'system',
  chatBg: { kind: 'solid', color: '#efeae2', url: null },
  bubbleColor: '#059669',
}
