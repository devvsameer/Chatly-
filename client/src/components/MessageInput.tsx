import { useEffect, useRef, useState } from 'react'
import type { Message } from '../api/types'
import { uploadImage } from '../api/upload'
import { compressImage } from '../lib/image'
import { errorMessage } from '../lib/errors'
import { cn } from '../lib/cn'
import { getSocket } from '../socket'
import { useChatStore } from '../store/chatStore'
import { toast } from '../store/toastStore'
import { StickerPicker } from './StickerPicker'
import {
  CheckIcon,
  EyeIcon,
  PaperclipIcon,
  PencilIcon,
  SendIcon,
  SmileIcon,
  XIcon,
} from './icons'
import { Spinner } from './Spinner'

interface MessageInputProps {
  chatId: string
  chatName: string
  editing?: Message | null
  onCancelEdit?: () => void
  onSaveEdit?: (text: string) => Promise<boolean>
}

export function MessageInput({
  chatId,
  chatName,
  editing = null,
  onCancelEdit,
  onSaveEdit,
}: MessageInputProps) {
  const sendMessage = useChatStore((state) => state.sendMessage)
  const [text, setText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [stickerOpen, setStickerOpen] = useState(false)
  const [viewOnceMode, setViewOnceMode] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const typingTimer = useRef<number | null>(null)
  const typingSentAt = useRef(0)

  useEffect(() => {
    setText('')
    setStickerOpen(false)
    setViewOnceMode(false)
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 60)
    return () => window.clearTimeout(focusTimer)
  }, [chatId])

  useEffect(() => {
    if (!editing) return
    setText(editing.text ?? '')
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 40)
    return () => window.clearTimeout(focusTimer)
  }, [editing])

  useEffect(() => {
    return () => {
      if (typingTimer.current) window.clearTimeout(typingTimer.current)
      getSocket()?.emit('typing', { chatId, isTyping: false })
    }
  }, [chatId])

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 128)}px`
  }, [text])

  const emitTyping = (isTyping: boolean) => {
    const socket = getSocket()
    if (!socket?.connected) return
    socket.emit('typing', { chatId, isTyping })
  }

  const handleChange = (value: string) => {
    setText(value)
    if (!value.trim()) {
      if (typingTimer.current) window.clearTimeout(typingTimer.current)
      typingSentAt.current = 0
      emitTyping(false)
      return
    }
    const now = Date.now()
    if (now - typingSentAt.current > 1500) {
      typingSentAt.current = now
      emitTyping(true)
    }
    if (typingTimer.current) window.clearTimeout(typingTimer.current)
    typingTimer.current = window.setTimeout(() => {
      typingSentAt.current = 0
      emitTyping(false)
    }, 2200)
  }

  const submit = async () => {
    const value = text.trim()
    if (!value) return
    if (editing) {
      const saved = await onSaveEdit?.(value)
      if (saved) {
        setText('')
        onCancelEdit?.()
      }
      return
    }
    sendMessage(chatId, { type: 'text', text: value })
    setText('')
    if (typingTimer.current) window.clearTimeout(typingTimer.current)
    typingSentAt.current = 0
    emitTyping(false)
    textareaRef.current?.focus()
  }

  const cancelEdit = () => {
    setText('')
    onCancelEdit?.()
  }

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file')
      return
    }
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      toast.error('Use JPEG, PNG, WEBP or GIF images')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Images must be 5 MB or smaller')
      return
    }

    if (viewOnceMode && file.type === 'image/gif') {
      toast.error('View-once photos cannot be GIFs')
      return
    }

    setUploading(true)
    try {
      if (file.type === 'image/gif') {
        const url = await uploadImage(file, 'chat', file.name)
        sendMessage(chatId, { type: 'gif', mediaUrl: url })
      } else {
        const compressed = await compressImage(file, 1280, 0.8)
        if (compressed.size > 5 * 1024 * 1024) {
          toast.error('That image is still too large after compressing — try a smaller one.')
          return
        }
        const url = await uploadImage(compressed, 'chat', compressed.name)
        sendMessage(chatId, {
          type: 'image',
          mediaUrl: url,
          viewOnce: viewOnceMode,
        })
        if (viewOnceMode) setViewOnceMode(false)
      }
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="relative shrink-0 border-t border-slate-200 bg-white/95 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto max-w-4xl px-2">
        {editing ? (
          <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 dark:bg-brand-950/50">
            <PencilIcon className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-300" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                Editing message
              </p>
              <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                {editing.text}
              </p>
            </div>
            <button
              type="button"
              onClick={cancelEdit}
              aria-label="Cancel editing"
              title="Cancel"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {viewOnceMode ? (
          <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <EyeIcon className="h-4 w-4 shrink-0" />
            View-once photo — it opens for 10 seconds, then disappears.
          </div>
        ) : null}

        {uploading ? (
          <div className="mb-1.5 flex items-center gap-2 px-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Spinner className="h-3.5 w-3.5" />
            {viewOnceMode ? 'Sending view-once photo…' : 'Sending photo…'}
          </div>
        ) : null}

        {stickerOpen ? (
          <StickerPicker
            onSend={(url, type) => {
              sendMessage(chatId, { type, mediaUrl: url })
              setStickerOpen(false)
            }}
            onClose={() => setStickerOpen(false)}
          />
        ) : null}

        <div className="flex items-end gap-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || Boolean(editing)}
            aria-label={viewOnceMode ? 'Attach a view-once photo' : 'Attach a photo'}
            title={viewOnceMode ? 'Attach a view-once photo' : 'Attach a photo'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <PaperclipIcon className={cn('h-5 w-5', uploading && 'animate-pulse')} />
          </button>

          <button
            type="button"
            onClick={() => setViewOnceMode((value) => !value)}
            disabled={Boolean(editing) || uploading}
            aria-label="Toggle view-once photo"
            aria-pressed={viewOnceMode}
            title="Send a view-once photo"
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition disabled:opacity-50',
              viewOnceMode
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
            )}
          >
            <EyeIcon className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setStickerOpen((open) => !open)}
            disabled={Boolean(editing)}
            aria-label="Stickers"
            aria-expanded={stickerOpen}
            title="Stickers"
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition',
              stickerOpen
                ? 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
            )}
          >
            <SmileIcon className="h-5 w-5" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(event) => handleChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && editing) {
                event.preventDefault()
                cancelEdit()
                return
              }
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void submit()
              }
            }}
            placeholder={editing ? 'Edit message' : `Message ${chatName}`}
            aria-label={editing ? 'Edit message' : `Message ${chatName}`}
            enterKeyHint="send"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-transparent bg-slate-100 px-3.5 py-2.5 text-sm leading-snug text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
          />

          <button
            type="button"
            onClick={() => void submit()}
            disabled={!text.trim()}
            aria-label={editing ? 'Save edited message' : 'Send message'}
            title={editing ? 'Save edit' : 'Send message'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-sm transition hover:bg-brand-700 disabled:pointer-events-none disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
          >
            {editing ? <CheckIcon className="h-5 w-5" /> : <SendIcon className="h-5 w-5" />}
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void handleFile(file)
          }}
        />
      </div>
    </div>
  )
}
