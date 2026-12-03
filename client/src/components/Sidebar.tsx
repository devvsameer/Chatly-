import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { MouseEvent } from 'react'
import type { ChatSummary } from '../api/types'
import { otherMember } from '../lib/chat'
import {
  notificationPermission,
  requestNotificationPermission,
  type NotificationPermissionState,
} from '../lib/notifications'
import { useAuthStore } from '../store/authStore'
import { useChatStore } from '../store/chatStore'
import { toast } from '../store/toastStore'
import { AddFriendModal } from './AddFriendModal'
import { Avatar } from './Avatar'
import { ChatListItem } from './ChatListItem'
import { ContextMenu } from './ContextMenu'
import type { ContextMenuItem } from './ContextMenu'
import { Logo } from './Logo'
import { RequestsList } from './RequestsList'
import {
  BellIcon,
  BellOffIcon,
  ExternalLinkIcon,
  MessageCircleIcon,
  PlusIcon,
  SettingsIcon,
  TrashIcon,
  UserIcon,
  XIcon,
} from './icons'

interface SidebarProps {
  /** Renders a close button when the sidebar is shown in the mobile drawer. */
  onClose?: () => void
}

export function Sidebar({ onClose }: SidebarProps) {
  const me = useAuthStore((state) => state.user)
  const chats = useChatStore((state) => state.chats)
  const chatsLoaded = useChatStore((state) => state.chatsLoaded)
  const chatsLoading = useChatStore((state) => state.chatsLoading)
  const deleteChat = useChatStore((state) => state.deleteChat)
  const [addFriendOpen, setAddFriendOpen] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number; chat: ChatSummary } | null>(null)
  const [permission, setPermission] = useState<NotificationPermissionState>(notificationPermission)
  const navigate = useNavigate()

  const closeMenu = useCallback(() => setMenu(null), [])

  const enableNotifications = async () => {
    const next = await requestNotificationPermission()
    setPermission(next)
    if (next === 'granted') toast.success('Chat notifications are on')
    else if (next === 'denied') toast.error('Notifications are blocked in your browser settings')
    else if (next === 'unsupported') toast.error('This browser does not support notifications')
  }

  const removeChat = async (chat: ChatSummary) => {
    if (!window.confirm('Delete this chat? It will be removed for you only.')) return
    const deleted = await deleteChat(chat.id)
    if (deleted) navigate('/')
  }

  if (!me) return null

  const openChatMenu = (event: MouseEvent<HTMLAnchorElement>, chat: ChatSummary) => {
    event.preventDefault()
    setMenu({ x: event.clientX, y: event.clientY, chat })
  }

  const buildChatMenu = (chat: ChatSummary): ContextMenuItem[] => {
    const member = otherMember(chat, me.id)
    const items: ContextMenuItem[] = [
      {
        id: 'open',
        label: 'Open chat',
        icon: <MessageCircleIcon className="h-4 w-4" />,
        onSelect: () => navigate(`/chat/${chat.id}`),
      },
      {
        id: 'new-tab',
        label: 'Open in new tab',
        icon: <ExternalLinkIcon className="h-4 w-4" />,
        onSelect: () => window.open(`/chat/${chat.id}`, '_blank', 'noopener,noreferrer'),
      },
    ]
    if (member) {
      items.push({
        id: 'profile',
        label: 'View profile',
        icon: <UserIcon className="h-4 w-4" />,
        onSelect: () => navigate(`/user/${member.username}`),
      })
    }
    items.push({
      id: 'delete',
      label: 'Delete chat',
      danger: true,
      icon: <TrashIcon className="h-4 w-4" />,
      onSelect: () => void removeChat(chat),
    })
    return items
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-slate-900">
      <header className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-[max(0.9rem,env(safe-area-inset-top))]">
        <Link to="/" className="flex items-center gap-2 rounded-lg px-1 py-1" aria-label="Chatly home">
          <Logo size="sm" />
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Chatly
          </h1>
        </Link>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void enableNotifications()}
            aria-label={
              permission === 'granted' ? 'Chat notifications are on' : 'Enable chat notifications'
            }
            title={
              permission === 'granted' ? 'Chat notifications are on' : 'Enable chat notifications'
            }
            className={
              permission === 'granted'
                ? 'flex h-10 w-10 items-center justify-center rounded-full text-brand-700 transition hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950/50'
                : 'flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
            }
          >
            {permission === 'granted' ? (
              <BellIcon className="h-5 w-5" />
            ) : (
              <BellOffIcon className="h-5 w-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setAddFriendOpen(true)}
            aria-label="Add a friend"
            title="Add a friend"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-brand-50 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-brand-950/50 dark:hover:text-brand-300"
          >
            <PlusIcon className="h-5 w-5" />
          </button>
          <Link
            to="/settings"
            aria-label="Settings"
            title="Settings"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <SettingsIcon className="h-5 w-5" />
          </Link>
          <Link to={`/user/${me.username}`} aria-label="Your profile" title="Your profile" className="ml-0.5">
            <Avatar name={me.displayName} src={me.avatarUrl} size="sm" />
          </Link>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chats menu"
              title="Close"
              className="ml-0.5 flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <XIcon className="h-5 w-5" />
            </button>
          ) : null}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
          <RequestsList />

          <div className="flex items-center justify-between px-4 pb-1.5 pt-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Messages
            </h2>
            {chats.length > 0 ? (
              <span className="text-[11px] font-medium text-slate-400">{chats.length}</span>
            ) : null}
          </div>

          {!chatsLoaded && chatsLoading ? (
            <div className="space-y-1 px-2" aria-hidden="true">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex animate-pulse items-center gap-3 px-2.5 py-2.5">
                  <div className="h-11 w-11 rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-2.5 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : chats.length === 0 ? (
            <div className="mx-4 mt-6 rounded-2xl border border-dashed border-slate-200 px-5 py-8 text-center dark:border-slate-700">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
                <MessageCircleIcon className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">
                No chats yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Add a friend by username and start your first conversation.
              </p>
              <button
                type="button"
                onClick={() => setAddFriendOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add a friend
              </button>
            </div>
          ) : (
            <nav aria-label="Chats" className="space-y-0.5">
              {chats.map((chat) => (
                <ChatListItem
                  key={chat.id}
                  chat={chat}
                  myId={me.id}
                  onContextMenu={(event) => openChatMenu(event, chat)}
                />
              ))}
            </nav>
          )}
        </div>
      </div>

      <AddFriendModal open={addFriendOpen} onClose={() => setAddFriendOpen(false)} />

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={buildChatMenu(menu.chat)}
          onClose={closeMenu}
          label="Chat actions"
        />
      ) : null}
    </div>
  )
}
