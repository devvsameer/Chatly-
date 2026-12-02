import { useEffect, useState } from 'react'
import { Outlet, useLocation, useMatch } from 'react-router-dom'
import type { ChatSummary, IncomingRequest, Message, ProfileUpdate, StatusUpdate } from '../api/types'
import { Sidebar } from '../components/Sidebar'
import { Spinner } from '../components/Spinner'
import { WifiOffIcon } from '../components/icons'
import { setLastRoute } from '../lib/storage'
import { cn } from '../lib/cn'
import { connectSocket } from '../socket'
import { useAuthStore } from '../store/authStore'
import { useChatStore } from '../store/chatStore'
import { useToastStore } from '../store/toastStore'

export function AppLayout() {
  const location = useLocation()
  const chatMatch = useMatch('/chat/:chatId')
  const settingsMatch = useMatch('/settings')
  const profileMatch = useMatch('/user/:username')
  const contentOpen = Boolean(chatMatch) || Boolean(settingsMatch) || Boolean(profileMatch)

  const [connected, setConnected] = useState(true)
  const [showBanner, setShowBanner] = useState(false)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    setLastRoute(location.pathname)
  }, [location.pathname])

  useEffect(() => {
    const state = useChatStore.getState()
    if (!state.chatsLoaded) void state.fetchChats()
    void state.fetchRequests()
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      if (useAuthStore.getState().status !== 'authed') return
      useToastStore.getState().push('Your session expired. Please log in again.', 'error')
      useAuthStore.getState().logout()
    }
    window.addEventListener('chatly:unauthorized', onUnauthorized)
    return () => window.removeEventListener('chatly:unauthorized', onUnauthorized)
  }, [])

  useEffect(() => {
    const socket = connectSocket()

    const onConnect = () => {
      setConnected(true)
      setSlow(false)
      void useChatStore.getState().refreshAfterReconnect()
    }
    const onDisconnect = () => setConnected(false)
    const onConnectError = (error: Error) => {
      setConnected(false)
      if (error.message === 'UNAUTHORIZED') {
        useAuthStore.getState().logout()
        useToastStore.getState().push('Please log in again.', 'error')
      }
    }
    const onMessage = (message: Message) => useChatStore.getState().receiveMessage(message)
    const onMessageUpdated = (message: Message) =>
      useChatStore.getState().applyMessageUpdate(message)
    const onStatus = (update: StatusUpdate) => useChatStore.getState().applyStatus(update)
    const onRequest = (request: IncomingRequest) => useChatStore.getState().receiveRequest(request)
    const onAccepted = (payload: { requestId?: string; chat: ChatSummary | null }) =>
      useChatStore.getState().requestAccepted(payload)
    const onProfile = (update: ProfileUpdate) => useChatStore.getState().profileUpdated(update)

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.on('message:new', onMessage)
    socket.on('message:updated', onMessageUpdated)
    socket.on('message:status', onStatus)
    socket.on('request:new', onRequest)
    socket.on('request:accepted', onAccepted)
    socket.on('profile:updated', onProfile)

    if (socket.connected) onConnect()
    else setConnected(false)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.off('message:new', onMessage)
      socket.off('message:updated', onMessageUpdated)
      socket.off('message:status', onStatus)
      socket.off('request:new', onRequest)
      socket.off('request:accepted', onAccepted)
      socket.off('profile:updated', onProfile)
    }
  }, [])

  useEffect(() => {
    if (connected) {
      setShowBanner(false)
      return
    }
    const showTimer = window.setTimeout(() => setShowBanner(true), 1200)
    const slowTimer = window.setTimeout(() => setSlow(true), 9000)
    return () => {
      window.clearTimeout(showTimer)
      window.clearTimeout(slowTimer)
    }
  }, [connected])

  return (
    <div className="relative flex h-dvh overflow-hidden bg-slate-100 dark:bg-slate-950">
      <aside
        className={cn(
          'h-full w-full flex-col border-slate-200 bg-white md:flex md:w-[370px] md:shrink-0 md:border-r dark:border-slate-800 dark:bg-slate-900',
          contentOpen ? 'hidden md:flex' : 'flex',
        )}
      >
        <Sidebar />
      </aside>

      <main
        className={cn(
          'h-full min-w-0 flex-1',
          contentOpen ? 'flex' : 'hidden md:flex',
        )}
      >
        <Outlet />
      </main>

      {showBanner && !connected ? (
        <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-40 flex justify-center px-3">
          <div className="flex items-center gap-2 rounded-full bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur animate-slide-up dark:bg-slate-800/95">
            <Spinner className="h-3.5 w-3.5" label="Connecting" />
            {slow ? 'Waking up the server — this can take ~30s' : 'Connecting…'}
            <WifiOffIcon className="h-3.5 w-3.5 opacity-60" />
          </div>
        </div>
      ) : null}
    </div>
  )
}
