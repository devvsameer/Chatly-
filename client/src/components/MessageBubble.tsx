import { Link } from 'react-router-dom'
import type { MouseEvent } from 'react'
import type { Message } from '../api/types'
import { readableTextColor, timestampColor } from '../lib/color'
import { cn } from '../lib/cn'
import { formatTime } from '../lib/time'
import { Avatar } from './Avatar'
import { ReadTicks } from './ReadTicks'
import { AlertCircleIcon, EllipsisIcon, EyeIcon, TrashIcon } from './icons'

interface MessageBubbleProps {
  message: Message
  isOwn: boolean
  bubbleColor: string
  onOpenActions?: () => void
  onContextMenu?: (event: MouseEvent<HTMLDivElement>) => void
  onOpenViewOnce?: () => void
}

export function MessageBubble({
  message,
  isOwn,
  bubbleColor,
  onOpenActions,
  onContextMenu,
  onOpenViewOnce,
}: MessageBubbleProps) {
  const textColor = isOwn ? readableTextColor(bubbleColor) : '#0f172a'
  const timeColor = isOwn ? timestampColor(bubbleColor) : 'rgb(100 116 139)'
  const isDeleted = Boolean(message.deletedAt)
  const isViewOnce = !isDeleted && message.viewOnce
  const isMedia = !isDeleted && !isViewOnce && (message.type === 'image' || message.type === 'gif')
  const isSticker = !isDeleted && message.type === 'sticker'
  const canShowActions = Boolean(isOwn && !isDeleted && message.id && !message.tempId && onOpenActions)
  const canOpenViewOnce = Boolean(!isOwn && !message.viewedAt && onOpenViewOnce)

  return (
    <div
      onContextMenu={onContextMenu}
      className={cn(
        'group flex w-full items-end gap-2 px-3 sm:px-4',
        isOwn ? 'flex-row-reverse' : 'flex-row',
      )}
    >
      <Link
        to={`/user/${message.sender.username}`}
        aria-label={`View ${message.sender.displayName}'s profile`}
        className="shrink-0 rounded-full transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <Avatar
          name={message.sender.displayName}
          src={message.sender.avatarUrl}
          size="xs"
          className="mb-1"
        />
      </Link>

      <div className={cn('min-w-0', isSticker ? 'max-w-[42%] sm:max-w-[30%]' : 'max-w-[80%] sm:max-w-[66%]')}>
        {isSticker && message.mediaUrl ? (
          <div className="animate-pop">
            <a href={message.mediaUrl} target="_blank" rel="noreferrer" className="block">
              <img
                src={message.mediaUrl}
                alt={`Sticker from ${message.sender.displayName}`}
                className="h-auto w-32 max-w-full drop-shadow-md sm:w-36"
                loading="lazy"
              />
            </a>
            <div className="mt-0.5 flex items-center justify-end gap-1">
              <span className="rounded-full bg-white/75 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 backdrop-blur dark:bg-slate-900/70 dark:text-slate-300">
                {formatTime(message.createdAt)}
              </span>
              {isOwn ? <ReadTicks status={message.status} color="#475569" className="h-3 w-3.5" /> : null}
            </div>
          </div>
        ) : (
          <div
            className={cn(
              'overflow-hidden rounded-2xl shadow-sm ring-1',
              isOwn
                ? 'rounded-br-md ring-black/5'
                : 'rounded-bl-md bg-white/95 ring-black/5 backdrop-blur-[1px]',
            )}
            style={isOwn ? { backgroundColor: bubbleColor } : undefined}
          >
            {isDeleted ? (
              <p
                className="flex items-center gap-1.5 px-3 py-2 text-[13.5px] italic leading-relaxed opacity-90 sm:text-sm"
                style={{ color: textColor }}
              >
                <TrashIcon className="h-3.5 w-3.5 shrink-0" />
                This message was deleted
              </p>
            ) : isViewOnce ? (
              <button
                type="button"
                onClick={canOpenViewOnce ? onOpenViewOnce : undefined}
                disabled={!canOpenViewOnce}
                aria-label={
                  message.viewedAt
                    ? 'View-once photo already opened'
                    : canOpenViewOnce
                      ? 'Open view-once photo'
                      : 'View-once photo'
                }
                className={cn(
                  'flex w-full items-center gap-2.5 px-3 py-2.5 text-left',
                  canOpenViewOnce ? 'cursor-pointer' : 'cursor-default',
                )}
                style={{ color: textColor }}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                    isOwn ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-700',
                  )}
                >
                  <EyeIcon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold leading-snug sm:text-sm">
                    {message.viewedAt
                      ? 'View-once photo opened'
                      : isOwn
                        ? 'View-once photo sent'
                        : 'Tap to view once'}
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 block text-[11px]',
                      isOwn ? 'opacity-80' : 'text-slate-500 dark:text-slate-400',
                    )}
                  >
                    {message.viewedAt
                      ? 'It can no longer be opened'
                      : 'Disappears after 10 seconds'}
                  </span>
                </span>
              </button>
            ) : isMedia && message.mediaUrl ? (
              <div className="p-1">
                <a href={message.mediaUrl} target="_blank" rel="noreferrer" className="relative block">
                  <img
                    src={message.mediaUrl}
                    alt={message.type === 'gif' ? 'GIF' : 'Photo'}
                    className="max-h-80 w-auto max-w-full rounded-xl object-cover"
                    loading="lazy"
                  />
                  {message.type === 'gif' ? (
                    <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">
                      GIF
                    </span>
                  ) : null}
                </a>
              </div>
            ) : (
              <p
                className="whitespace-pre-wrap break-words px-3 py-2 text-[13.5px] leading-relaxed sm:text-sm"
                style={{ color: textColor }}
              >
                {message.text}
              </p>
            )}

            <div
              className={cn(
                'flex items-center justify-end gap-1 text-[10px] leading-none',
                isMedia ? 'px-2.5 pb-1.5 pt-0.5' : 'px-3 pb-1.5 pt-0',
              )}
              style={{ color: timeColor }}
            >
              {message.failed ? (
                <span className="mr-1 inline-flex items-center gap-0.5 font-semibold text-rose-200">
                  <AlertCircleIcon className="h-3 w-3" /> Not sent
                </span>
              ) : null}
              <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
              {message.editedAt && !isDeleted ? (
                <span className="font-medium opacity-80">edited</span>
              ) : null}
              {isOwn && !isDeleted ? (
                <ReadTicks status={message.status} color={timeColor} />
              ) : null}
            </div>
          </div>
        )}
      </div>

      {canShowActions ? (
        <button
          type="button"
          onClick={onOpenActions}
          aria-label="Message actions"
          title="Edit or delete this message"
          className="mb-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 opacity-70 transition hover:bg-slate-200/70 hover:text-slate-700 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:opacity-0 sm:group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <EllipsisIcon className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}
