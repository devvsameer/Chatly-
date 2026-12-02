import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { MouseEvent } from 'react'
import type { IncomingRequest } from '../api/types'
import { useChatStore } from '../store/chatStore'
import { Avatar } from './Avatar'
import { ContextMenu } from './ContextMenu'
import type { ContextMenuItem } from './ContextMenu'
import { CheckIcon, UserIcon, XIcon } from './icons'
import { Spinner } from './Spinner'

export function RequestsList() {
  const requests = useChatStore((state) => state.requests)
  const acceptRequest = useChatStore((state) => state.acceptRequest)
  const declineRequest = useChatStore((state) => state.declineRequest)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; request: IncomingRequest } | null>(null)
  const navigate = useNavigate()

  const closeMenu = useCallback(() => setMenu(null), [])

  if (requests.length === 0) return null

  const handle = async (id: string, action: 'accept' | 'decline') => {
    setBusyId(id)
    try {
      if (action === 'accept') await acceptRequest(id)
      else await declineRequest(id)
    } finally {
      setBusyId(null)
    }
  }

  const openRequestMenu = (event: MouseEvent<HTMLDivElement>, request: IncomingRequest) => {
    event.preventDefault()
    setMenu({ x: event.clientX, y: event.clientY, request })
  }

  const buildRequestMenu = (request: IncomingRequest): ContextMenuItem[] => [
    {
      id: 'profile',
      label: 'View profile',
      icon: <UserIcon className="h-4 w-4" />,
      onSelect: () => navigate(`/user/${request.from.username}`),
    },
    {
      id: 'accept',
      label: 'Accept request',
      icon: <CheckIcon className="h-4 w-4" />,
      disabled: busyId === request.id,
      onSelect: () => void handle(request.id, 'accept'),
    },
    {
      id: 'decline',
      label: 'Decline request',
      danger: true,
      icon: <XIcon className="h-4 w-4" />,
      disabled: busyId === request.id,
      onSelect: () => void handle(request.id, 'decline'),
    },
  ]

  return (
    <section aria-labelledby="requests-heading" className="px-2 pb-1 pt-1">
      <div className="flex items-center justify-between px-2.5 pb-1.5">
        <h2
          id="requests-heading"
          className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
        >
          Requests{' '}
          <span className="ml-0.5 rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
            {requests.length}
          </span>
        </h2>
      </div>
      <div className="space-y-1">
        {requests.map((request) => (
          <div
            key={request.id}
            onContextMenu={(event) => openRequestMenu(event, request)}
            className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60"
          >
            <Link
              to={`/user/${request.from.username}`}
              aria-label={`View ${request.from.displayName}'s profile`}
              className="shrink-0 rounded-full transition hover:opacity-85"
            >
              <Avatar name={request.from.displayName} src={request.from.avatarUrl} size="sm" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                to={`/user/${request.from.username}`}
                className="block truncate text-[13px] font-semibold text-slate-900 hover:underline dark:text-slate-100"
              >
                {request.from.displayName}
              </Link>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                @{request.from.username}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void handle(request.id, 'accept')}
                disabled={busyId === request.id}
                aria-label={`Accept request from ${request.from.displayName}`}
                title="Accept"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-60"
              >
                {busyId === request.id ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <CheckIcon className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void handle(request.id, 'decline')}
                disabled={busyId === request.id}
                aria-label={`Decline request from ${request.from.displayName}`}
                title="Decline"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700 dark:hover:bg-slate-700"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={buildRequestMenu(menu.request)}
          onClose={closeMenu}
          label="Request actions"
        />
      ) : null}
    </section>
  )
}
