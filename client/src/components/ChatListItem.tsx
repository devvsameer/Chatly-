import { NavLink } from 'react-router-dom'
import type { MouseEvent } from 'react'
import type { ChatSummary } from '../api/types'
import { otherMember, previewText } from '../lib/chat'
import { cn } from '../lib/cn'
import { formatListTime } from '../lib/time'
import { Avatar } from './Avatar'

interface ChatListItemProps {
  chat: ChatSummary
  myId: string
  onContextMenu?: (event: MouseEvent<HTMLAnchorElement>) => void
}

export function ChatListItem({ chat, myId, onContextMenu }: ChatListItemProps) {
  const member = otherMember(chat, myId)
  const name = member?.displayName ?? 'Unknown'
  const hasUnread = chat.unreadCount > 0

  return (
    <NavLink
      to={`/chat/${chat.id}`}
      onContextMenu={onContextMenu}
      className={({ isActive }) =>
        cn(
          'mx-2 flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors',
          isActive
            ? 'bg-brand-50 dark:bg-brand-950/40'
            : 'hover:bg-slate-100 dark:hover:bg-slate-800/70',
        )
      }
    >
      <Avatar name={name} src={member?.avatarUrl} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p
            className={cn(
              'truncate text-sm text-slate-900 dark:text-slate-100',
              hasUnread ? 'font-bold' : 'font-semibold',
            )}
          >
            {name}
          </p>
          {chat.lastMessage ? (
            <span
              className={cn(
                'shrink-0 text-[11px]',
                hasUnread ? 'font-semibold text-brand-600 dark:text-brand-400' : 'text-slate-400',
              )}
            >
              {formatListTime(chat.lastMessage.createdAt)}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p
            className={cn(
              'line-clamp-1 min-w-0 text-[13px]',
              hasUnread ? 'font-medium text-slate-700 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400',
            )}
          >
            {previewText(chat.lastMessage, myId)}
          </p>
          {hasUnread ? (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">
              {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
            </span>
          ) : null}
        </div>
      </div>
    </NavLink>
  )
}
