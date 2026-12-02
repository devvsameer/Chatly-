import { useEffect, useRef, useState } from 'react'
import { deleteSticker as apiDeleteSticker, listStickers, uploadSticker } from '../api/stickers'
import type { Sticker } from '../api/types'
import { errorMessage } from '../lib/errors'
import { cn } from '../lib/cn'
import { PlusIcon } from './icons'
import { Spinner } from './Spinner'
import { toast } from '../store/toastStore'

interface StickerPickerProps {
  onSend: (url: string) => void
  onClose: () => void
}

export function StickerPicker({ onSend, onClose }: StickerPickerProps) {
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const pressTimer = useRef<number | null>(null)
  const longPressed = useRef(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    listStickers()
      .then((result) => {
        if (active) setStickers(result.stickers)
      })
      .catch((error: unknown) => {
        if (active) toast.error(errorMessage(error))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const onFile = async (file: File) => {
    if (file.size > 1024 * 1024) {
      toast.error('Stickers must be 1 MB or smaller')
      return
    }
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      toast.error('Use a JPEG, PNG, WEBP or GIF image')
      return
    }
    setUploading(true)
    try {
      const { sticker } = await uploadSticker(file)
      setStickers((current) => [sticker, ...current])
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const removeSticker = async (sticker: Sticker) => {
    if (!window.confirm('Delete this sticker? It cannot be undone.')) return
    try {
      await apiDeleteSticker(sticker.id)
      setStickers((current) => current.filter((item) => item.id !== sticker.id))
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const startPress = (sticker: Sticker) => {
    longPressed.current = false
    pressTimer.current = window.setTimeout(() => {
      longPressed.current = true
      void removeSticker(sticker)
    }, 650)
  }

  const endPress = () => {
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current)
      pressTimer.current = null
    }
  }

  return (
    <div className="mb-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-lg dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          My stickers
        </p>
        <span className="text-[10px] text-slate-400">Long-press to delete</span>
      </div>

      {loading ? (
        <div className="flex h-24 items-center justify-center text-slate-400">
          <Spinner className="h-5 w-5" />
        </div>
      ) : (
        <div className="grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-5">
          {stickers.map((sticker) => (
            <button
              key={sticker.id}
              type="button"
              onPointerDown={() => startPress(sticker)}
              onPointerUp={endPress}
              onPointerLeave={endPress}
              onPointerCancel={endPress}
              onContextMenu={(event) => {
                event.preventDefault()
                void removeSticker(sticker)
              }}
              onClick={() => {
                if (longPressed.current) return
                onSend(sticker.url)
              }}
              aria-label="Send sticker"
              className={cn(
                'flex aspect-square items-center justify-center rounded-xl p-1 transition hover:bg-slate-100 dark:hover:bg-slate-700',
              )}
            >
              <img
                src={sticker.url}
                alt=""
                className="max-h-full max-w-full object-contain"
                loading="lazy"
              />
            </button>
          ))}

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label="Upload a sticker"
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 text-slate-400 transition hover:border-brand-400 hover:text-brand-600 disabled:opacity-60 dark:border-slate-600"
          >
            {uploading ? <Spinner className="h-5 w-5" /> : <PlusIcon className="h-5 w-5" />}
            <span className="text-[10px] font-semibold">Add</span>
          </button>
        </div>
      )}

      {stickers.length === 0 && !loading ? (
        <p className="px-1 pb-1 pt-2 text-center text-[11px] text-slate-400">
          Upload small PNGs, WEBPs or GIFs to use as stickers.
        </p>
      ) : null}

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp,image/jpeg,image/gif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void onFile(file)
        }}
      />
    </div>
  )
}
