import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../api/http'
import { sendRequest } from '../api/requests'
import type { ProfileRelationship, ProfileVisitor, UserProfileResponse } from '../api/types'
import { getProfileVisitors, getUserProfile, unfriend as apiUnfriend } from '../api/users'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { MobileMenuButton } from '../components/MobileMenuButton'
import { Spinner } from '../components/Spinner'
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckIcon,
  EyeIcon,
  MessageCircleIcon,
  PencilIcon,
  TrashIcon,
  UserPlusIcon,
  XIcon,
} from '../components/icons'
import { errorMessage } from '../lib/errors'
import { formatListTime, formatMonthYear } from '../lib/time'
import { useChatStore } from '../store/chatStore'
import { toast } from '../store/toastStore'

type Profile = UserProfileResponse['profile']

export function ProfilePage() {
  const { username = '' } = useParams<{ username: string }>()
  const navigate = useNavigate()
  const acceptRequest = useChatStore((state) => state.acceptRequest)
  const declineRequest = useChatStore((state) => state.declineRequest)

  const [profile, setProfile] = useState<Profile | null>(null)
  const [relationship, setRelationship] = useState<ProfileRelationship | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'add' | 'accept' | 'decline' | 'unfriend' | null>(null)
  const [visitors, setVisitors] = useState<ProfileVisitor[]>([])
  const [visitorsLoading, setVisitorsLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setNotFound(false)
    setError(null)
    setProfile(null)
    setRelationship(null)

    getUserProfile(username)
      .then((data) => {
        if (cancelled) return
        setProfile(data.profile)
        setRelationship(data.relationship)
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        if (loadError instanceof ApiError && loadError.status === 404) {
          setNotFound(true)
        } else {
          setError(errorMessage(loadError))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [username])

  useEffect(() => {
    if (relationship?.status !== 'self') {
      setVisitors([])
      return
    }
    let cancelled = false
    setVisitorsLoading(true)
    getProfileVisitors()
      .then((data) => {
        if (!cancelled) setVisitors(data.visitors)
      })
      .catch(() => {
        // Visitor history is optional; the profile still works without it.
      })
      .finally(() => {
        if (!cancelled) setVisitorsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [relationship?.status])

  const addFriend = async () => {
    if (!profile) return
    setBusy('add')
    setError(null)
    try {
      await sendRequest(profile.username)
      setRelationship({ status: 'outgoing', chatId: null, requestId: null })
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(null)
    }
  }

  const accept = async () => {
    if (!relationship?.requestId) return
    setBusy('accept')
    setError(null)
    try {
      const chat = await acceptRequest(relationship.requestId)
      if (chat) {
        setRelationship({ status: 'friends', chatId: chat.id, requestId: null })
        navigate(`/chat/${chat.id}`)
      }
    } finally {
      setBusy(null)
    }
  }

  const decline = async () => {
    if (!relationship?.requestId) return
    setBusy('decline')
    setError(null)
    try {
      const declined = await declineRequest(relationship.requestId)
      if (declined) setRelationship({ status: 'none', chatId: null, requestId: null })
    } finally {
      setBusy(null)
    }
  }

  const unfriendUser = async () => {
    if (!profile || !relationship?.chatId) return
    if (
      !window.confirm(
        `Remove ${profile.displayName} from your friends? Your chat history will be deleted.`,
      )
    ) {
      return
    }
    setBusy('unfriend')
    setError(null)
    try {
      await apiUnfriend(profile.username)
      useChatStore.getState().friendRemoved({
        userId: profile.id,
        chatId: relationship.chatId,
      })
      setRelationship({ status: 'none', chatId: null, requestId: null })
      toast.success(`You are no longer friends with ${profile.displayName}`)
    } catch (unfriendError) {
      setError(errorMessage(unfriendError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b border-slate-200 bg-white/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
        <MobileMenuButton />
        <Link
          to="/"
          aria-label="Back to chats"
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-[15px] font-bold text-slate-900 dark:text-white">Profile</h1>
      </header>

      <div className="mx-auto w-full max-w-md px-4 py-6">
        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner className="h-7 w-7 text-brand-600" />
          </div>
        ) : notFound ? (
          <div className="rounded-3xl bg-white px-6 py-10 text-center shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <UserPlusIcon className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              User not found
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              No one has the username @{username}. Check the spelling and try again.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Back to chats
            </Link>
          </div>
        ) : error && !profile ? (
          <div
            role="alert"
            className="rounded-3xl bg-white px-6 py-8 text-center shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Could not load profile
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Try again
            </Button>
          </div>
        ) : profile && relationship ? (
          <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            <div className="h-28 bg-gradient-to-br from-brand-400 via-brand-600 to-sky-600" />
            <div className="px-5 pb-6">
              <div className="-mt-10 flex items-end justify-between gap-3">
                <Avatar
                  name={profile.displayName}
                  src={profile.avatarUrl}
                  size="xl"
                  className="ring-4 ring-white dark:ring-slate-900"
                />
                {relationship.status === 'friends' ? (
                  <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                    <CheckIcon className="h-3.5 w-3.5" />
                    Friends
                  </span>
                ) : relationship.status === 'outgoing' ? (
                  <span className="mb-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                    Request sent
                  </span>
                ) : null}
              </div>

              <h2 className="mt-3 truncate text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {profile.displayName}
              </h2>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                @{profile.username}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <CalendarIcon className="h-3.5 w-3.5" />
                Member since {formatMonthYear(profile.createdAt)}
              </p>

              {error ? (
                <p
                  role="alert"
                  className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-5 space-y-2">
                {relationship.status === 'self' ? (
                  <>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      This is your profile. Other people see your name, picture and username.
                    </p>
                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => navigate('/settings')}
                    >
                      <PencilIcon className="h-4 w-4" />
                      Edit profile
                    </Button>

                    <section className="[margin-top:1.5rem] rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                          <EyeIcon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                          Profile visitors
                        </h3>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Last 24 h
                        </span>
                      </div>

                      {visitorsLoading ? (
                        <div className="flex justify-center py-4">
                          <Spinner className="h-5 w-5 text-brand-600" />
                        </div>
                      ) : visitors.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          Nobody visited your profile in the last 24 hours.
                        </p>
                      ) : (
                        <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {visitors.map((visitor) => (
                            <li key={visitor.user.id} className="flex items-center gap-2.5 py-2">
                              <Avatar
                                name={visitor.user.displayName}
                                src={visitor.user.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <Link
                                  to={`/user/${visitor.user.username}`}
                                  className="block truncate text-sm font-semibold text-slate-900 hover:underline dark:text-white"
                                >
                                  {visitor.user.displayName}
                                </Link>
                                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                  @{visitor.user.username}
                                </p>
                              </div>
                              <time
                                dateTime={visitor.visitedAt}
                                className="shrink-0 text-[11px] text-slate-400"
                              >
                                {formatListTime(visitor.visitedAt)}
                              </time>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </>
                ) : relationship.status === 'friends' && relationship.chatId ? (
                  <>
                    <Button
                      className="w-full"
                      onClick={() => navigate(`/chat/${relationship.chatId}`)}
                    >
                      <MessageCircleIcon className="h-4 w-4" />
                      Message
                    </Button>
                    <Button
                      variant="secondary"
                      className="w-full text-rose-600 dark:text-rose-400"
                      loading={busy === 'unfriend'}
                      onClick={() => void unfriendUser()}
                    >
                      <TrashIcon className="h-4 w-4" />
                      Unfriend
                    </Button>
                  </>
                ) : relationship.status === 'incoming' ? (
                  <>
                    <Button className="w-full" loading={busy === 'accept'} onClick={() => void accept()}>
                      <CheckIcon className="h-4 w-4" />
                      Accept friend request
                    </Button>
                    <Button
                      variant="secondary"
                      className="w-full"
                      loading={busy === 'decline'}
                      onClick={() => void decline()}
                    >
                      <XIcon className="h-4 w-4" />
                      Decline
                    </Button>
                    <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                      {profile.displayName} wants to connect with you.
                    </p>
                  </>
                ) : relationship.status === 'outgoing' ? (
                  <>
                    <Button variant="secondary" className="w-full" disabled>
                      <CheckIcon className="h-4 w-4" />
                      Friend request sent
                    </Button>
                    <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                      You can message each other once {profile.displayName} accepts.
                    </p>
                  </>
                ) : (
                  <>
                    <Button
                      className="w-full"
                      loading={busy === 'add'}
                      onClick={() => void addFriend()}
                    >
                      <UserPlusIcon className="h-4 w-4" />
                      Add friend
                    </Button>
                    <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                      Send a friend request to start a conversation.
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}
