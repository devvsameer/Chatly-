import { create } from 'zustand'
import type {
  ChatSummary,
  IncomingRequest,
  Message,
  MessageStatus,
  MessageType,
  ProfileUpdate,
  StatusUpdate,
} from '../api/types'
import { deleteChat as apiDeleteChat, listChats, markChatRead } from '../api/chats'
import {
  deleteMessage as apiDeleteMessage,
  editMessage as apiEditMessage,
  forwardMessage as apiForwardMessage,
  getMessages,
  viewMessage as apiViewMessage,
} from '../api/messages'
import {
  acceptRequest as apiAcceptRequest,
  declineRequest as apiDeclineRequest,
  listIncomingRequests,
} from '../api/requests'
import { getSocket } from '../socket'
import { errorMessage } from '../lib/errors'
import { useAuthStore } from './authStore'
import { toast } from './toastStore'

interface ChatMeta {
  loaded: boolean
  loadingInitial: boolean
  hasMore: boolean
  nextBefore: string | null
  loadingOlder: boolean
}

interface ChatState {
  chats: ChatSummary[]
  requests: IncomingRequest[]
  chatsLoaded: boolean
  chatsLoading: boolean
  requestsLoading: boolean
  activeChatId: string | null
  messagesByChat: Record<string, Message[]>
  metaByChat: Record<string, ChatMeta>
  fetchChats: (silent?: boolean) => Promise<void>
  fetchRequests: (silent?: boolean) => Promise<void>
  openChat: (chatId: string) => Promise<void>
  loadOlder: (chatId: string) => Promise<void>
  markRead: (chatId: string) => void
  sendMessage: (
    chatId: string,
    input: { type: MessageType; text?: string; mediaUrl?: string; viewOnce?: boolean },
  ) => void
  editMessage: (chatId: string, messageId: string, text: string) => Promise<boolean>
  deleteMessage: (chatId: string, messageId: string) => Promise<boolean>
  forwardMessage: (chatId: string, messageId: string, toChatId: string) => Promise<boolean>
  viewOnce: (chatId: string, messageId: string) => Promise<string | null>
  deleteChat: (chatId: string) => Promise<boolean>
  friendRemoved: (payload: { userId: string; chatId: string }) => void
  receiveMessage: (message: Message) => void
  applyMessageUpdate: (message: Message) => void
  applyStatus: (update: StatusUpdate) => void
  receiveRequest: (request: IncomingRequest) => void
  requestAccepted: (payload: { requestId?: string; chat: ChatSummary | null }) => void
  profileUpdated: (update: ProfileUpdate) => void
  acceptRequest: (id: string) => Promise<ChatSummary | null>
  declineRequest: (id: string) => Promise<boolean>
  refreshAfterReconnect: () => Promise<void>
  reset: () => void
}

const STATUS_RANK: Record<MessageStatus, number> = { sent: 0, delivered: 1, read: 2 }

const emptyMeta: ChatMeta = {
  loaded: false,
  loadingInitial: false,
  hasMore: true,
  nextBefore: null,
  loadingOlder: false,
}

const initialState = {
  chats: [] as ChatSummary[],
  requests: [] as IncomingRequest[],
  chatsLoaded: false,
  chatsLoading: false,
  requestsLoading: false,
  activeChatId: null as string | null,
  messagesByChat: {} as Record<string, Message[]>,
  metaByChat: {} as Record<string, ChatMeta>,
}

function sortChats(chats: ChatSummary[]): ChatSummary[] {
  return [...chats].sort(
    (a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime(),
  )
}

function upsertChat(chats: ChatSummary[], chat: ChatSummary): ChatSummary[] {
  return sortChats([chat, ...chats.filter((item) => item.id !== chat.id)])
}

function mergeMessages(existing: Message[], incoming: Message[]): Message[] {
  const map = new Map<string, Message>()
  for (const message of existing) map.set(message.id, message)
  for (const message of incoming) {
    const previous = map.get(message.id)
    // Never downgrade a read receipt that already arrived locally.
    if (previous && STATUS_RANK[previous.status] > STATUS_RANK[message.status]) continue
    map.set(message.id, previous ? { ...previous, ...message } : message)
  }
  return [...map.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
}

function messagePreview(message: Message): string {
  if (message.deletedAt) return 'Message deleted'
  if (message.viewOnce) return message.viewedAt ? 'View-once photo opened' : 'View-once photo'
  switch (message.type) {
    case 'image':
      return '📷 Photo'
    case 'gif':
      return 'GIF'
    case 'sticker':
      return 'Sticker'
    default:
      return message.text ?? ''
  }
}

function showBrowserNotification(message: Message): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  if (document.visibilityState === 'visible') return
  try {
    const notification = new Notification(message.sender.displayName, {
      body: messagePreview(message),
      tag: message.chatId,
    })
    notification.onclick = () => {
      window.focus()
      window.location.assign(`/chat/${message.chatId}`)
      notification.close()
    }
  } catch {
    // Some browsers block constructing notifications even after permission.
  }
}

interface SendAck {
  message?: Message
  tempId?: string
  error?: { code: string; message: string }
}

let tempCounter = 0

export const useChatStore = create<ChatState>()((set, get) => ({
  ...initialState,

  fetchChats: async (silent = false) => {
    if (get().chatsLoading) return
    set({ chatsLoading: true })
    try {
      const { chats } = await listChats()
      set({ chats: sortChats(chats), chatsLoaded: true, chatsLoading: false })
    } catch (error) {
      set({ chatsLoading: false, chatsLoaded: true })
      if (!silent) toast.error(errorMessage(error))
    }
  },

  fetchRequests: async (silent = false) => {
    if (get().requestsLoading) return
    set({ requestsLoading: true })
    try {
      const { requests } = await listIncomingRequests()
      set({ requests, requestsLoading: false })
    } catch (error) {
      set({ requestsLoading: false })
      if (!silent) toast.error(errorMessage(error))
    }
  },

  openChat: async (chatId) => {
    set({ activeChatId: chatId })
    if (get().chats.length === 0 && !get().chatsLoaded) void get().fetchChats(true)

    const meta = get().metaByChat[chatId]
    if (!meta?.loaded && !meta?.loadingInitial) {
      set((state) => ({
        metaByChat: {
          ...state.metaByChat,
          [chatId]: { ...emptyMeta, ...state.metaByChat[chatId], loadingInitial: true },
        },
      }))
      try {
        const page = await getMessages(chatId)
        set((state) => {
          const existing = state.messagesByChat[chatId] ?? []
          return {
            messagesByChat: {
              ...state.messagesByChat,
              [chatId]: mergeMessages(existing, page.messages),
            },
            metaByChat: {
              ...state.metaByChat,
              [chatId]: {
                loaded: true,
                loadingInitial: false,
                hasMore: page.hasMore,
                nextBefore: page.nextBefore ?? page.messages[0]?.createdAt ?? null,
                loadingOlder: false,
              },
            },
          }
        })
      } catch (error) {
        set((state) => ({
          metaByChat: {
            ...state.metaByChat,
            [chatId]: { ...emptyMeta, loaded: true, hasMore: false },
          },
        }))
        toast.error(errorMessage(error))
      }
    }

    get().markRead(chatId)
  },

  loadOlder: async (chatId) => {
    const meta = get().metaByChat[chatId]
    if (!meta?.loaded || !meta.hasMore || meta.loadingOlder) return
    const before = meta.nextBefore ?? get().messagesByChat[chatId]?.[0]?.createdAt
    if (!before) return

    set((state) => ({
      metaByChat: { ...state.metaByChat, [chatId]: { ...meta, loadingOlder: true } },
    }))
    try {
      const page = await getMessages(chatId, { before })
      set((state) => ({
        messagesByChat: {
          ...state.messagesByChat,
          [chatId]: mergeMessages(state.messagesByChat[chatId] ?? [], page.messages),
        },
        metaByChat: {
          ...state.metaByChat,
          [chatId]: {
            ...state.metaByChat[chatId],
            hasMore: page.hasMore,
            nextBefore: page.nextBefore ?? page.messages[0]?.createdAt ?? before,
            loadingOlder: false,
          },
        },
      }))
    } catch (error) {
      set((state) => ({
        metaByChat: {
          ...state.metaByChat,
          [chatId]: { ...state.metaByChat[chatId], loadingOlder: false },
        },
      }))
      toast.error(errorMessage(error))
    }
  },

  markRead: (chatId) => {
    const me = useAuthStore.getState().user
    if (!me) return
    if (document.visibilityState !== 'visible') return
    const chat = get().chats.find((item) => item.id === chatId)
    const messages = get().messagesByChat[chatId] ?? []
    const hasUnreadMessages = messages.some(
      (message) => message.sender.id !== me.id && message.status !== 'read',
    )
    if ((!chat || chat.unreadCount === 0) && !hasUnreadMessages) return

    set((state) => ({
      chats: state.chats.map((item) =>
        item.id === chatId ? { ...item, unreadCount: 0 } : item,
      ),
      messagesByChat: state.messagesByChat[chatId]
        ? {
            ...state.messagesByChat,
            [chatId]: state.messagesByChat[chatId].map((message) =>
              message.sender.id !== me.id && message.status !== 'read'
                ? { ...message, status: 'read' as MessageStatus, readAt: message.readAt ?? new Date().toISOString() }
                : message,
            ),
          }
        : state.messagesByChat,
    }))

    getSocket()?.emit('message:read', { chatId })
    void markChatRead(chatId).catch(() => {
      // The socket event usually already handled it; retried on next open.
    })
  },

  sendMessage: (chatId, input) => {
    const me = useAuthStore.getState().user
    const chat = get().chats.find((item) => item.id === chatId)
    if (!me || !chat) {
      toast.error('Chat not found')
      return
    }

    tempCounter += 1
    const tempId = `temp-${Date.now()}-${tempCounter}`
    const optimistic: Message = {
      id: tempId,
      chatId,
      sender: {
        id: me.id,
        username: me.username,
        displayName: me.displayName,
        avatarUrl: me.avatarUrl,
      },
      type: input.type,
      text: input.type === 'text' ? (input.text ?? '') : null,
      mediaUrl: input.type === 'text' ? null : (input.mediaUrl ?? null),
      status: 'sent',
      deliveredAt: null,
      readAt: null,
      editedAt: null,
      deletedAt: null,
      viewOnce: input.type === 'image' && input.viewOnce === true,
      viewedAt: null,
      createdAt: new Date().toISOString(),
      tempId,
    }

    set((state) => ({
      messagesByChat: {
        ...state.messagesByChat,
        [chatId]: mergeMessages(state.messagesByChat[chatId] ?? [], [optimistic]),
      },
      chats: sortChats([
        {
          ...chat,
          lastMessage: {
            id: tempId,
            senderId: me.id,
            type: optimistic.type,
            text: optimistic.text,
            mediaUrl: optimistic.viewOnce ? null : optimistic.mediaUrl,
            deletedAt: null,
            viewOnce: optimistic.viewOnce,
            createdAt: optimistic.createdAt,
          },
          lastActivityAt: optimistic.createdAt,
        },
        ...state.chats.filter((item) => item.id !== chatId),
      ]),
    }))

    const socket = getSocket()
    if (!socket?.connected) {
      set((state) => ({
        messagesByChat: {
          ...state.messagesByChat,
          [chatId]: (state.messagesByChat[chatId] ?? []).map((message) =>
            message.tempId === tempId ? { ...message, failed: true } : message,
          ),
        },
      }))
      toast.error('You are offline. Reconnect and try again.')
      return
    }

    const payload =
      input.type === 'text'
        ? { chatId, type: input.type, text: input.text, tempId }
        : {
            chatId,
            type: input.type,
            mediaUrl: input.mediaUrl,
            viewOnce: optimistic.viewOnce,
            tempId,
          }

    const fail = (message: string) => {
      set((state) => ({
        messagesByChat: {
          ...state.messagesByChat,
          [chatId]: (state.messagesByChat[chatId] ?? []).map((item) =>
            item.tempId === tempId ? { ...item, failed: true } : item,
          ),
        },
      }))
      toast.error(message)
    }

    socket.timeout(15000).emit(
      'message:send',
      payload,
      (timeoutError: Error | null, response: SendAck) => {
        if (timeoutError) {
          fail('The message could not be sent. Check your connection.')
          return
        }
        if (response?.error) {
          fail(response.error.message)
          return
        }
        if (!response?.message) return

        const saved = response.message
        set((state) => ({
          messagesByChat: {
            ...state.messagesByChat,
            [chatId]: (state.messagesByChat[chatId] ?? [])
              .map((item) => (item.tempId === tempId ? saved : item))
              .filter(
                (item, index, list) => list.findIndex((other) => other.id === item.id) === index,
              ),
          },
          chats: sortChats(
            state.chats.map((item) =>
              item.id === chatId
                ? {
                    ...item,
                    lastMessage: {
                      id: saved.id,
                      senderId: saved.sender.id,
                      type: saved.type,
                      text: saved.text,
                      mediaUrl: saved.mediaUrl,
                      deletedAt: saved.deletedAt,
                      viewOnce: saved.viewOnce,
                      createdAt: saved.createdAt,
                    },
                    lastActivityAt: saved.createdAt,
                  }
                : item,
            ),
          ),
        }))
      },
    )
  },

  editMessage: async (chatId, messageId, text) => {
    try {
      const { message } = await apiEditMessage(chatId, messageId, text)
      get().applyMessageUpdate(message)
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  },

  deleteMessage: async (chatId, messageId) => {
    try {
      const { message } = await apiDeleteMessage(chatId, messageId)
      get().applyMessageUpdate(message)
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  },

  forwardMessage: async (chatId, messageId, toChatId) => {
    try {
      const { message } = await apiForwardMessage(chatId, messageId, toChatId)
      get().receiveMessage(message)
      toast.success('Message forwarded')
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  },

  viewOnce: async (chatId, messageId) => {
    try {
      const { url, message } = await apiViewMessage(chatId, messageId)
      get().applyMessageUpdate(message)
      return url
    } catch (error) {
      toast.error(errorMessage(error))
      return null
    }
  },

  deleteChat: async (chatId) => {
    try {
      await apiDeleteChat(chatId)
      set((state) => {
        const messagesByChat = { ...state.messagesByChat }
        const metaByChat = { ...state.metaByChat }
        delete messagesByChat[chatId]
        delete metaByChat[chatId]
        return {
          chats: state.chats.filter((chat) => chat.id !== chatId),
          messagesByChat,
          metaByChat,
          activeChatId: state.activeChatId === chatId ? null : state.activeChatId,
        }
      })
      toast.success('Chat deleted')
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  },

  friendRemoved: ({ chatId }) => {
    set((state) => {
      const messagesByChat = { ...state.messagesByChat }
      const metaByChat = { ...state.metaByChat }
      delete messagesByChat[chatId]
      delete metaByChat[chatId]
      return {
        chats: state.chats.filter((chat) => chat.id !== chatId),
        messagesByChat,
        metaByChat,
        activeChatId: state.activeChatId === chatId ? null : state.activeChatId,
      }
    })
  },

  receiveMessage: (message) => {
    const me = useAuthStore.getState().user
    if (!me) return
    const isOwn = message.sender.id === me.id
    const isActive = get().activeChatId === message.chatId
    const isVisible = document.visibilityState === 'visible'
    const chat = get().chats.find((item) => item.id === message.chatId)

    if (!isOwn) {
      getSocket()?.emit('message:delivered', { messageId: message.id })
    }

    set((state) => {
      const messages = state.messagesByChat[message.chatId]
      return {
        messagesByChat:
          messages && !messages.some((item) => item.id === message.id)
            ? {
                ...state.messagesByChat,
                [message.chatId]: mergeMessages(messages, [message]),
              }
            : state.messagesByChat,
      }
    })

    if (!isOwn && !(isActive && isVisible)) {
      toast.info(`${message.sender.displayName}: ${messagePreview(message)}`)
      showBrowserNotification(message)
    }

    if (!chat) {
      void get().fetchChats(true)
      void get().fetchRequests(true)
      return
    }

    set((state) => ({
      chats: sortChats(
        state.chats.map((item) => {
          if (item.id !== message.chatId) return item
          return {
            ...item,
            lastMessage: {
              id: message.id,
              senderId: message.sender.id,
              type: message.type,
              text: message.text,
              mediaUrl: message.viewOnce ? null : message.mediaUrl,
              deletedAt: message.deletedAt,
              viewOnce: message.viewOnce,
              createdAt: message.createdAt,
            },
            lastActivityAt: message.createdAt,
            unreadCount:
              isOwn || (isActive && isVisible)
                ? item.unreadCount
                : item.unreadCount + 1,
          }
        }),
      ),
    }))

    if (!isOwn && isActive && isVisible) {
      get().markRead(message.chatId)
    }
  },

  applyMessageUpdate: (message) => {
    const me = useAuthStore.getState().user
    set((state) => {
      const existing = state.messagesByChat[message.chatId]
      const previous = existing?.find((item) => item.id === message.id)
      const wasUnread = Boolean(
        me && previous && previous.sender.id !== me.id && previous.status !== 'read',
      )

      return {
        messagesByChat:
          existing && previous
            ? {
                ...state.messagesByChat,
                [message.chatId]: existing.map((item) => {
                  if (item.id !== message.id) return item
                  const status =
                    STATUS_RANK[item.status] > STATUS_RANK[message.status]
                      ? item.status
                      : message.status
                  return { ...item, ...message, status }
                }),
              }
            : state.messagesByChat,
        chats: state.chats.map((chat) => {
          if (chat.id !== message.chatId) return chat
          return {
            ...chat,
            lastMessage:
              chat.lastMessage?.id === message.id
                ? {
                    ...chat.lastMessage,
                    type: message.type,
                    text: message.text,
                    mediaUrl: message.mediaUrl,
                    deletedAt: message.deletedAt,
                  }
                : chat.lastMessage,
            unreadCount:
              message.deletedAt && wasUnread
                ? Math.max(0, chat.unreadCount - 1)
                : chat.unreadCount,
          }
        }),
      }
    })
  },

  applyStatus: (update) => {
    const me = useAuthStore.getState().user
    if (!me) return
    const messages = get().messagesByChat[update.chatId]
    if (!messages) return

    const cutoff = update.upTo ? new Date(update.upTo).getTime() : Number.POSITIVE_INFINITY
    set((state) => ({
      messagesByChat: {
        ...state.messagesByChat,
        [update.chatId]: (state.messagesByChat[update.chatId] ?? []).map((message) => {
          if (message.sender.id !== me.id) return message
          if (update.messageId && message.id !== update.messageId) return message
          if (!update.messageId && new Date(message.createdAt).getTime() > cutoff) return message
          if (STATUS_RANK[message.status] >= STATUS_RANK[update.status]) return message
          return {
            ...message,
            status: update.status,
            deliveredAt:
              update.status === 'delivered' || update.status === 'read'
                ? (message.deliveredAt ?? new Date().toISOString())
                : message.deliveredAt,
            readAt:
              update.status === 'read' ? (message.readAt ?? new Date().toISOString()) : message.readAt,
          }
        }),
      },
    }))
  },

  receiveRequest: (request) => {
    set((state) =>
      state.requests.some((item) => item.id === request.id)
        ? state
        : { requests: [request, ...state.requests] },
    )
    toast.info(`${request.from.displayName} sent you a friend request`)
  },

  requestAccepted: (payload) => {
    const alreadyKnown = payload.chat
      ? get().chats.some((item) => item.id === payload.chat?.id)
      : false
    set((state) => ({
      requests: payload.requestId
        ? state.requests.filter((item) => item.id !== payload.requestId)
        : state.requests,
      chats: payload.chat ? upsertChat(state.chats, payload.chat) : state.chats,
    }))
    void get().fetchChats(true)
    if (!alreadyKnown) toast.success('You are now connected')
  },

  profileUpdated: (update) => {
    const applyUser = <T extends { id: string; username: string; displayName: string; avatarUrl: string | null }>(
      user: T,
    ): T =>
      user.id === update.userId
        ? {
            ...user,
            username: update.username,
            displayName: update.displayName,
            avatarUrl: update.avatarUrl,
          }
        : user

    set((state) => ({
      chats: state.chats.map((chat) => ({
        ...chat,
        members: chat.members.map(applyUser),
      })),
      messagesByChat: Object.fromEntries(
        Object.entries(state.messagesByChat).map(([chatId, messages]) => [
          chatId,
          messages.map((message) => ({ ...message, sender: applyUser(message.sender) })),
        ]),
      ),
      requests: state.requests.map((request) => ({ ...request, from: applyUser(request.from) })),
    }))
  },

  acceptRequest: async (id) => {
    try {
      const { chat } = await apiAcceptRequest(id)
      set((state) => ({
        requests: state.requests.filter((item) => item.id !== id),
        chats: chat ? upsertChat(state.chats, chat) : state.chats,
      }))
      return chat
    } catch (error) {
      toast.error(errorMessage(error))
      return null
    }
  },

  declineRequest: async (id) => {
    try {
      await apiDeclineRequest(id)
      set((state) => ({ requests: state.requests.filter((item) => item.id !== id) }))
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  },

  refreshAfterReconnect: async () => {
    await get().fetchChats(true)
    await get().fetchRequests(true)

    const active = get().activeChatId
    if (!active) return
    if (get().metaByChat[active]?.loaded) {
      try {
        const page = await getMessages(active)
        set((state) => ({
          messagesByChat: {
            ...state.messagesByChat,
            [active]: mergeMessages(state.messagesByChat[active] ?? [], page.messages),
          },
          metaByChat: {
            ...state.metaByChat,
            [active]: {
              ...state.metaByChat[active],
              hasMore: page.hasMore,
              nextBefore: state.metaByChat[active]?.nextBefore ?? page.nextBefore,
            },
          },
        }))
      } catch {
        // Keep whatever is cached.
      }
    }
    if (document.visibilityState === 'visible') get().markRead(active)
  },

  reset: () => set({ ...initialState }),
}))

useAuthStore.subscribe((state, previous) => {
  if (previous.status === 'authed' && state.status === 'anon') {
    useChatStore.getState().reset()
  }
})
