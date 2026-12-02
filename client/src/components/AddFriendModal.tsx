import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/http'
import { searchUsers } from '../api/users'
import { sendRequest } from '../api/requests'
import type { PublicUser } from '../api/types'
import { errorMessage } from '../lib/errors'
import { useChatStore } from '../store/chatStore'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { Modal } from './Modal'
import { CheckIcon, SearchIcon, UserPlusIcon } from './icons'

interface AddFriendModalProps {
  open: boolean
  onClose: () => void
}

type Stage = 'search' | 'found' | 'sent'

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'USER_NOT_FOUND':
        return 'No one has that username. Check the spelling and try again.'
      case 'SELF':
        return "That's your own username — try a friend's."
      case 'ALREADY_FRIENDS':
        return 'You already have a chat with this person.'
      case 'PENDING':
        return 'You already sent this person a request.'
      case 'INCOMING_PENDING':
        return 'They already sent you a request — check your requests list.'
      case 'RATE_LIMITED':
        return 'Too many attempts. Wait a minute and try again.'
      default:
        return error.message
    }
  }
  return errorMessage(error)
}

export function AddFriendModal({ open, onClose }: AddFriendModalProps) {
  const chats = useChatStore((state) => state.chats)
  const requests = useChatStore((state) => state.requests)
  const [username, setUsername] = useState('')
  const [stage, setStage] = useState<Stage>('search')
  const [found, setFound] = useState<PublicUser | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open) return
    setUsername('')
    setStage('search')
    setFound(null)
    setError(null)
    setSearching(false)
    setSending(false)
  }, [open])

  const search = async () => {
    const trimmed = username.trim().toLowerCase()
    if (!/^[a-z0-9_]{3,20}$/.test(trimmed)) {
      setError('Enter a username (3–20 lowercase letters, numbers or underscores).')
      return
    }
    setSearching(true)
    setError(null)
    try {
      const result = await searchUsers(trimmed)
      setFound(result.user)
      setStage('found')
    } catch (searchError) {
      setError(describeError(searchError))
    } finally {
      setSearching(false)
    }
  }

  const send = async () => {
    if (!found) return
    setSending(true)
    setError(null)
    try {
      await sendRequest(found.username)
      setStage('sent')
    } catch (sendError) {
      setError(describeError(sendError))
    } finally {
      setSending(false)
    }
  }

  const alreadyFriends = Boolean(
    found && chats.some((chat) => chat.members.some((member) => member.id === found.id)),
  )
  const incomingPending = Boolean(
    found && requests.some((request) => request.from.id === found.id),
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a friend"
      description="Find someone by their exact username."
    >
      <div className="space-y-4 px-5 py-5">
        {stage === 'sent' && found ? (
          <div className="flex flex-col items-center py-4 text-center animate-pop">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <CheckIcon className="h-7 w-7" />
            </div>
            <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">Request sent</p>
            <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
              We let {found.displayName} know. You'll see the chat here as soon as they accept.
            </p>
            <Button className="mt-5 w-full" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <>
            {stage === 'search' ? (
              <div>
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    autoFocus
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        void search()
                      }
                    }}
                    placeholder="username"
                    aria-label="Username to find"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <Button className="mt-3 w-full" loading={searching} onClick={() => void search()}>
                  {searching ? 'Searching…' : 'Find user'}
                </Button>
              </div>
            ) : null}

            {stage === 'found' && found ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="flex items-center gap-3">
                  <Avatar name={found.displayName} src={found.avatarUrl} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {found.displayName}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      @{found.username}
                    </p>
                    {alreadyFriends ? (
                      <p className="mt-0.5 text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                        Already friends
                      </p>
                    ) : incomingPending ? (
                      <p className="mt-0.5 text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                        Sent you a request — see Requests
                      </p>
                    ) : null}
                  </div>
                  {alreadyFriends ? (
                    <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                      Friends
                    </span>
                  ) : incomingPending ? (
                    <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                      Pending
                    </span>
                  ) : (
                    <Button size="sm" loading={sending} onClick={() => void send()}>
                      <UserPlusIcon className="h-4 w-4" />
                      Send
                    </Button>
                  )}
                </div>
              </div>
            ) : null}

            {stage === 'found' && found ? (
              <Link
                to={`/user/${found.username}`}
                onClick={onClose}
                className="block text-center text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
              >
                View full profile
              </Link>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {error}
              </p>
            ) : null}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Usernames are case-insensitive.
              </p>
              {stage === 'found' ? (
                <button
                  type="button"
                  onClick={() => {
                    setStage('search')
                    setFound(null)
                    setError(null)
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
                >
                  Search again
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
