import type { IChatBg, ISettings, IUser } from '../models/User.js'
import type { IMessage } from '../models/Message.js'

export interface PublicUserDto {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface SettingsDto {
  appTheme: 'light' | 'dark' | 'system'
  chatBg: { kind: 'solid' | 'image'; color: string; url: string | null }
  bubbleColor: string
}

export interface MeDto extends PublicUserDto {
  settings: SettingsDto
  createdAt: string
}

export interface MessageDto {
  id: string
  chatId: string
  sender: PublicUserDto
  type: 'text' | 'image' | 'gif' | 'sticker'
  text: string | null
  mediaUrl: string | null
  status: 'sent' | 'delivered' | 'read'
  deliveredAt: string | null
  readAt: string | null
  editedAt: string | null
  deletedAt: string | null
  viewOnce: boolean
  viewedAt: string | null
  createdAt: string
}

export interface ChatDto {
  id: string
  members: PublicUserDto[]
  lastMessage: {
    id: string
    senderId: string
    type: 'text' | 'image' | 'gif' | 'sticker'
    text: string | null
    mediaUrl: string | null
    deletedAt: string | null
    viewOnce: boolean
    createdAt: string
  } | null
  lastActivityAt: string
  unreadCount: number
}

type UserLike = Pick<IUser, 'username' | 'displayName' | 'avatarUrl'> & { _id: unknown }

export function publicUser(user: UserLike): PublicUserDto {
  return {
    id: String(user._id),
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl ?? null,
  }
}

export function normalizeSettings(settings?: Partial<ISettings> | null): SettingsDto {
  const chatBg: Partial<IChatBg> = settings?.chatBg ?? {}
  return {
    appTheme: settings?.appTheme ?? 'system',
    chatBg: {
      kind: chatBg.kind === 'image' ? 'image' : 'solid',
      color: chatBg.color ?? '#efeae2',
      url: chatBg.url ?? null,
    },
    bubbleColor: settings?.bubbleColor ?? '#059669',
  }
}

export function meDto(user: IUser): MeDto {
  return {
    ...publicUser(user),
    settings: normalizeSettings(user.settings),
    createdAt: new Date(user.createdAt).toISOString(),
  }
}

export function messageDto(message: IMessage, sender: PublicUserDto): MessageDto {
  return {
    id: String(message._id),
    chatId: String(message.chat),
    sender,
    type: message.type,
    text: message.text ?? null,
    // The URL of a view-once photo is only handed out by POST .../view.
    mediaUrl: message.viewOnce ? null : (message.mediaUrl ?? null),
    status: message.status,
    deliveredAt: message.deliveredAt ? new Date(message.deliveredAt).toISOString() : null,
    readAt: message.readAt ? new Date(message.readAt).toISOString() : null,
    editedAt: message.editedAt ? new Date(message.editedAt).toISOString() : null,
    deletedAt: message.deletedAt ? new Date(message.deletedAt).toISOString() : null,
    viewOnce: Boolean(message.viewOnce),
    viewedAt: message.viewedAt ? new Date(message.viewedAt).toISOString() : null,
    createdAt: new Date(message.createdAt).toISOString(),
  }
}
