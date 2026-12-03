import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ChatSummary, Message, PublicUser } from '../api/types'
import { Avatar } from '../components/Avatar'
import { ContextMenu } from '../components/ContextMenu'
import type { ContextMenuItem } from '../components/ContextMenu'
import { ForwardModal } from '../components/ForwardModal'
import { MessageActions } from '../components/MessageActions'
import { MessageBubble } from '../components/MessageBubble'
import { MessageInput } from '../components/MessageInput'
import { MobileMenuButton } from '../components/MobileMenuButton'
import { Spinner } from '../components/Spinner'
import { ViewOnceViewer } from '../components/ViewOnceViewer'
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  CopyIcon,
  EllipsisIcon,
  ExternalLinkIcon,
  ForwardIcon,
  MessageCircleIcon,
  PencilIcon,
  TrashIcon,
  UserIcon,
} from '../components/icons'
import { cn } from '../lib/cn'
import { copyToClipboard } from '../lib/clipboard'
import { otherMember } from '../lib/chat'
import { canDeleteMessage, canEditMessage } from '../lib/messageWindows'
import { formatDay, isSameDay } from '../lib/time'
import { getSocket } from '../socket'
import { useAuthStore } from '../store/authStore'
import { useChatStore } from '../store/chatStore'
import { toast } from '../store/toastStore'

interface ChatHeaderProps {
  member: PublicUser
  typing: boolean
  onMenu: (event: MouseEvent<HTMLButtonElement>) => void
}

function ChatHeader({ member, typing, onMenu }: ChatHeaderProps) {
  return (
    <header className="z-10 flex shrink-0 items-center gap-1.5 border-b border-slate-200 bg-white/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <MobileMenuButton />
      <Link
        to="/"
        aria-label="Back to chats"
        className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 md:hidden"
      >
        <ArrowLeftIcon className="h-5 w-5" />
      </Link>
      <Link
        to={`/user/${member.username}`}
        aria-label={`View ${member.displayName}'s profile`}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:hover:bg-slate-800/70"
      >
        <Avatar name={member.displayName} src={member.avatarUrl} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-slate-900 dark:text-white">
            {member.displayName}
          </p>
          <p
            className={cn(
              'truncate text-xs',
              typing ? 'font-medium text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400',
            )}
          >
            {typing ? 'typing…' : `@${member.username}`}
          </p>
        </div>
      </Link>
      <button
        type="button"
        onClick={onMenu}
        aria-label="Chat actions"
        title="Chat actions"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <EllipsisIcon className="h-5 w-5" />
      </button>
    </header>
  )
}

function DaySeparator({ iso }: { iso: string }) {
  return (
    <div className="flex justify-center py-2.5">
      <span className="rounded-full bg-white/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 shadow-sm ring-1 ring-black/5 backdrop-blur dark:bg-slate-900/75 dark:text-slate-300">
        {formatDay(iso)}
      </span>
    </div>
  )
}

interface TypingEvent {
  chatId: string
  userId: string
  isTyping: boolean
}

export function ChatPage() {
  const { chatId } = useParams<{ chatId: string }>()
  const navigate = useNavigate()
  const me = useAuthStore((state) => state.user)
  const chat = useChatStore((state) =>
    chatId ? state.chats.find((item) => item.id === chatId) : undefined,
  ) as ChatSummary | undefined
  const chatsLoaded = useChatStore((state) => state.chatsLoaded)
  const chatsLoading = useChatStore((state) => state.chatsLoading)
  const messages = useChatStore((state) =>
    chatId ? state.messagesByChat[chatId] : undefined,
  ) as Message[] | undefined
  const meta = useChatStore((state) => (chatId ? state.metaByChat[chatId] : undefined))
  const openChat = useChatStore((state) => state.openChat)
  const loadOlder = useChatStore((state) => state.loadOlder)
  const markRead = useChatStore((state) => state.markRead)
  const editMessage = useChatStore((state) => state.editMessage)
  const deleteMessage = useChatStore((state) => state.deleteMessage)
  const deleteChat = useChatStore((state) => state.deleteChat)

  const [typing, setTyping] = useState(false)
  const [actionMessage, setActionMessage] = useState<Message | null>(null)
  const [editingMessage, setEditingMessage] = useState<Message | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; message: Message } | null>(null)
  const [headerMenu, setHeaderMenu] = useState<{ x: number; y: number } | null>(null)
  const [forwardingMessage, setForwardingMessage] = useState<Message | null>(null)
  const [viewOnceMessage, setViewOnceMessage] = useState<Message | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const atBottomRef = useRef(true)
  const [atBottom, setAtBottom] = useState(true)
  const prependHeightRef = useRef<number | null>(null)

  useEffect(() => {
    if (chatId) void openChat(chatId)
  }, [chatId, openChat])

  useEffect(() => {
    setActionMessage(null)
    setEditingMessage(null)
    setMenu(null)
    setHeaderMenu(null)
    setForwardingMessage(null)
    setViewOnceMessage(null)
  }, [chatId])

  useEffect(() => {
    if (!chatId) return
    const onVisibility = () => {
      if (document.visibilityState === 'visible') markRead(chatId)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [chatId, markRead])

  useEffect(() => {
    if (!chatId) return
    setTyping(false)
    let timeout: number | null = null
    const socket = getSocket()
    if (!socket) return

    const onTyping = (payload: TypingEvent) => {
      if (payload.chatId !== chatId) return
      setTyping(payload.isTyping)
      if (timeout) window.clearTimeout(timeout)
      if (payload.isTyping) {
        timeout = window.setTimeout(() => setTyping(false), 3500)
      }
    }

    socket.on('typing', onTyping)
    return () => {
      socket.off('typing', onTyping)
      if (timeout) window.clearTimeout(timeout)
    }
  }, [chatId])

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const onMediaLoad = () => {
      if (atBottomRef.current) element.scrollTop = element.scrollHeight
    }
    element.addEventListener('load', onMediaLoad, true)
    return () => element.removeEventListener('load', onMediaLoad, true)
  }, [])

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const element = scrollRef.current
    if (!element) return
    element.scrollTo({ top: element.scrollHeight, behavior })
    atBottomRef.current = true
    setAtBottom(true)
  }

  const lastMessageId = messages?.[messages.length - 1]?.id

  useEffect(() => {
    if (!atBottomRef.current) return
    const element = scrollRef.current
    if (!element) return
    element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' })
  }, [lastMessageId, chatId])

  useLayoutEffect(() => {
    const element = scrollRef.current
    const previousHeight = prependHeightRef.current
    if (!element || previousHeight === null) return
    const delta = element.scrollHeight - previousHeight
    if (delta > 0) element.scrollTop += delta
    prependHeightRef.current = null
  }, [messages?.length])

  const loadOlderWithAnchor = async () => {
    if (!chatId) return
    const element = scrollRef.current
    if (!element) return
    prependHeightRef.current = element.scrollHeight
    await loadOlder(chatId)
  }

  const closeMenu = useCallback(() => setMenu(null), [])

  const copyText = async (text: string) => {
    const copied = await copyToClipboard(text)
    if (copied) toast.success('Copied to clipboard')
    else toast.error('Could not copy the text')
  }

  const openMessageMenu = (event: MouseEvent<HTMLDivElement>, message: Message) => {
    event.preventDefault()
    setMenu({ x: event.clientX, y: event.clientY, message })
  }

  const buildMessageMenu = (message: Message): ContextMenuItem[] => {
    const own = message.sender.id === me?.id
    const isDeleted = Boolean(message.deletedAt)
    const text = !isDeleted && message.type === 'text' ? message.text : null
    const mediaUrl = !isDeleted ? message.mediaUrl : null
    const items: ContextMenuItem[] = []

    if (text) {
      items.push({
        id: 'copy',
        label: 'Copy text',
        icon: <CopyIcon className="h-4 w-4" />,
        onSelect: () => void copyText(text),
      })
    }
    if (!isDeleted && !message.viewOnce && !message.tempId) {
      items.push({
        id: 'forward',
        label: 'Forward',
        icon: <ForwardIcon className="h-4 w-4" />,
        onSelect: () => setForwardingMessage(message),
      })
    }
    if (own && canEditMessage(message)) {
      items.push({
        id: 'edit',
        label: 'Edit message',
        icon: <PencilIcon className="h-4 w-4" />,
        onSelect: () => setEditingMessage(message),
      })
    }
    if (own && canDeleteMessage(message)) {
      items.push({
        id: 'delete',
        label: 'Delete message',
        danger: true,
        icon: <TrashIcon className="h-4 w-4" />,
        onSelect: () => setActionMessage(message),
      })
    }
    if (mediaUrl) {
      items.push({
        id: 'open-media',
        label:
          message.type === 'gif' ? 'Open GIF' : message.type === 'sticker' ? 'Open sticker' : 'Open photo',
        icon: <ExternalLinkIcon className="h-4 w-4" />,
        onSelect: () => window.open(mediaUrl, '_blank', 'noopener,noreferrer'),
      })
    }
    items.push({
      id: 'profile',
      label: 'View profile',
      icon: <UserIcon className="h-4 w-4" />,
      onSelect: () => navigate(`/user/${message.sender.username}`),
    })
    return items
  }

  if (!chatId || !me) return null

  if (!chat) {
    if (!chatsLoaded || chatsLoading) {
      return (
        <div className="flex h-full w-full items-center justify-center">
          <Spinner className="h-7 w-7 text-brand-600" />
        </div>
      )
    }
    return (
      <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
          <MessageCircleIcon className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Chat not found</h2>
        <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
          This conversation may have been removed, or you are not a member of it.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to chats
        </Link>
      </div>
    )
  }

  const member = otherMember(chat, me.id)
  if (!member) return null

  const removeChat = async () => {
    if (!window.confirm('Delete this chat? It will be removed for you only.')) return
    const deleted = await deleteChat(chat.id)
    if (deleted) navigate('/')
  }

  const headerMenuItems: ContextMenuItem[] = [
    {
      id: 'profile',
      label: 'View profile',
      icon: <UserIcon className="h-4 w-4" />,
      onSelect: () => navigate(`/user/${member.username}`),
    },
    {
      id: 'delete-chat',
      label: 'Delete chat',
      danger: true,
      icon: <TrashIcon className="h-4 w-4" />,
      onSelect: () => void removeChat(),
    },
  ]

  const backgroundStyle =
    me.settings.chatBg.kind === 'image' && me.settings.chatBg.url
      ? {
          backgroundImage: `linear-gradient(rgba(15,23,42,0.06), rgba(15,23,42,0.10)), url("${me.settings.chatBg.url}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { backgroundColor: me.settings.chatBg.color || '#efeae2' }

  const rows: ReactNode[] = []
  let previousIso: string | null = null
  for (const message of messages ?? []) {
    if (!previousIso || !isSameDay(previousIso, message.createdAt)) {
      rows.push(<DaySeparator key={`day-${message.id}`} iso={message.createdAt} />)
    }
    previousIso = message.createdAt
    rows.push(
      <MessageBubble
        key={message.id}
        message={message}
        isOwn={message.sender.id === me.id}
        bubbleColor={me.settings.bubbleColor}
        onOpenActions={
          message.sender.id === me.id ? () => setActionMessage(message) : undefined
        }
        onContextMenu={(event) => openMessageMenu(event, message)}
        onOpenViewOnce={
          message.viewOnce && !message.viewedAt && message.sender.id !== me.id
            ? () => setViewOnceMessage(message)
            : undefined
        }
      />,
    )
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <ChatHeader
        member={member}
        typing={typing}
        onMenu={(event) => {
          event.preventDefault()
          setHeaderMenu({ x: event.clientX, y: event.clientY })
        }}
      />

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={(event) => {
            const element = event.currentTarget
            const distance = element.scrollHeight - element.scrollTop - element.clientHeight
            const nearBottom = distance < 140
            atBottomRef.current = nearBottom
            setAtBottom(nearBottom)
            if (element.scrollTop < 120) void loadOlderWithAnchor()
          }}
          className="absolute inset-0 overflow-y-auto overscroll-contain"
          style={backgroundStyle}
        >
          <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-end gap-0.5 py-2">
            {meta?.hasMore ? (
              <div className="flex justify-center py-2">
                <button
                  type="button"
                  onClick={() => void loadOlderWithAnchor()}
                  disabled={meta.loadingOlder}
                  className="rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-white disabled:opacity-60 dark:bg-slate-900/80 dark:text-slate-300"
                >
                  {meta.loadingOlder ? 'Loading…' : 'Load earlier messages'}
                </button>
              </div>
            ) : null}

            {meta?.loadingInitial ? (
              <div className="flex flex-1 items-center justify-center py-10">
                <Spinner className="h-6 w-6 text-brand-600" />
              </div>
            ) : null}

            {meta?.loaded && (messages?.length ?? 0) === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                <Avatar name={member.displayName} src={member.avatarUrl} size="lg" />
                <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                  {member.displayName}
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  This is the start of your conversation. Say hello 👋
                </p>
              </div>
            ) : null}

            {rows}

            {typing ? (
              <div className="flex items-end gap-2 px-3 sm:px-4">
                <Avatar name={member.displayName} src={member.avatarUrl} size="xs" className="mb-1" />
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-white/95 px-3.5 py-2.5 shadow-sm">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {!atBottom ? (
          <button
            type="button"
            onClick={() => scrollToBottom()}
            className="absolute bottom-3 right-3 flex h-10 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-slate-700 shadow-lg ring-1 ring-black/5 transition hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-white/10"
            aria-label="Jump to latest messages"
          >
            <ArrowDownIcon className="h-4 w-4" />
            Latest
          </button>
        ) : null}
      </div>

      <MessageInput
        chatId={chat.id}
        chatName={member.displayName}
        editing={editingMessage}
        onCancelEdit={() => setEditingMessage(null)}
        onSaveEdit={async (text) => {
          if (!editingMessage) return false
          const saved = await editMessage(chat.id, editingMessage.id, text)
          if (saved) setEditingMessage(null)
          return saved
        }}
      />

      <MessageActions
        message={actionMessage}
        onClose={() => setActionMessage(null)}
        onEdit={(message) => {
          setEditingMessage(message)
          setActionMessage(null)
        }}
        onDelete={async (message) => {
          const deleted = await deleteMessage(chat.id, message.id)
          if (deleted) setActionMessage(null)
        }}
      />

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={buildMessageMenu(menu.message)}
          onClose={closeMenu}
          label="Message actions"
        />
      ) : null}

      {headerMenu ? (
        <ContextMenu
          x={headerMenu.x}
          y={headerMenu.y}
          items={headerMenuItems}
          onClose={() => setHeaderMenu(null)}
          label="Chat actions"
        />
      ) : null}

      <ForwardModal message={forwardingMessage} onClose={() => setForwardingMessage(null)} />
      <ViewOnceViewer message={viewOnceMessage} onClose={() => setViewOnceMessage(null)} />
    </div>
  )
}
