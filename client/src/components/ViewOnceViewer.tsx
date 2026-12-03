import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Message } from '../api/types'
import { cn } from '../lib/cn'
import { useChatStore } from '../store/chatStore'
import { EyeIcon, TimerIcon, XIcon } from './icons'
import { Spinner } from './Spinner'

interface ViewOnceViewerProps {
  message: Message | null
  onClose: () => void
}

const VIEW_SECONDS = 10

export function ViewOnceViewer({ message, onClose }: ViewOnceViewerProps) {
  const openViewOnce = useChatStore((state) => state.viewOnce)
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [remaining, setRemaining] = useState(VIEW_SECONDS)
  const [hidden, setHidden] = useState(false)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!message) {
      setUrl(null)
      setLoading(false)
      setFailed(false)
      setRemaining(VIEW_SECONDS)
      setHidden(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setFailed(false)
    setUrl(null)
    setRemaining(VIEW_SECONDS)

    void openViewOnce(message.chatId, message.id).then((result) => {
      if (cancelled) return
      if (result) setUrl(result)
      else setFailed(true)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [message, openViewOnce])

  useEffect(() => {
    if (!url) return
    const interval = window.setInterval(() => {
      setRemaining((value) => Math.max(0, value - 1))
    }, 1000)
    // Keep the deadline fixed even if the parent re-renders and passes a new callback.
    const timeout = window.setTimeout(() => onCloseRef.current(), VIEW_SECONDS * 1000)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(timeout)
    }
  }, [url])

  useEffect(() => {
    if (!message) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onVisibility = () => setHidden(document.visibilityState !== 'visible')
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('keydown', onKey)
    }
  }, [message, onClose])

  if (!message) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="View-once photo"
      className="fixed inset-0 z-[95] flex flex-col bg-slate-950 text-white"
      onContextMenu={(event) => event.preventDefault()}
    >
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <EyeIcon className="h-4 w-4" />
          View once
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold tabular-nums">
            <TimerIcon className="h-3.5 w-3.5" />
            {remaining}s
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close view-once photo"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-4">
        {loading ? (
          <Spinner className="h-8 w-8 text-white" />
        ) : failed ? (
          <p className="max-w-xs text-center text-sm text-slate-300">
            This photo could not be opened. It may have already been viewed.
          </p>
        ) : url ? (
          <>
            <img
              src={url}
              alt="View-once photo"
              draggable={false}
              onDragStart={(event) => event.preventDefault()}
              className={cn(
                'view-once-image max-h-full max-w-full rounded-xl object-contain transition duration-200',
                hidden && 'scale-95 blur-2xl',
              )}
            />
            {hidden ? (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40">
                <p className="rounded-full bg-slate-900/90 px-4 py-2 text-xs font-semibold">
                  Photo hidden while the window is in the background
                </p>
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      <p className="px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-xs leading-relaxed text-slate-400">
        This photo disappears after {VIEW_SECONDS} seconds and is not stored in your chat history.
        Browsers cannot fully block screenshots or screen recording.
      </p>
    </div>,
    document.body,
  )
}
