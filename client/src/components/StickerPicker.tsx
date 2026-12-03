import { useEffect, useRef, useState } from 'react'
import { searchGifs } from '../api/gifs'
import { deleteSticker as apiDeleteSticker, listStickers, uploadSticker } from '../api/stickers'
import type { Gif, Sticker } from '../api/types'
import { errorMessage } from '../lib/errors'
import { cn } from '../lib/cn'
import { PlusIcon, SearchIcon } from './icons'
import { Spinner } from './Spinner'
import { toast } from '../store/toastStore'

interface StickerPickerProps {
  onSend: (url: string, type: 'sticker' | 'gif') => void
  onClose: () => void
}

type Tab = 'stickers' | 'gifs'

export function StickerPicker({ onSend, onClose }: StickerPickerProps) {
  const [tab, setTab] = useState<Tab>('stickers')
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [query, setQuery] = useState('')
  const [gifs, setGifs] = useState<Gif[]>([])
  const [gifLoading, setGifLoading] = useState(false)
  const [gifError, setGifError] = useState<string | null>(null)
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

  const loadGifs = async (value: string) => {
    setGifLoading(true)
    setGifError(null)
    try {
      const result = await searchGifs(value)
      setGifs(result.gifs)
      if (result.gifs.length === 0) setGifError('No GIFs found. Try another search.')
    } catch (error) {
      setGifError(errorMessage(error))
    } finally {
      setGifLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'gifs' && gifs.length === 0 && !gifLoading && !gifError) {
      void loadGifs('')
    }
  }, [tab, gifs.length, gifLoading, gifError])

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
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900/60">
          {(
            [
              ['stickers', 'My stickers'],
              ['gifs', 'GIFs'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11px] font-bold transition',
                tab === value
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'stickers' ? (
          <span className="text-[10px] text-slate-400">Long-press to delete</span>
        ) : null}
      </div>

      {tab === 'stickers' ? (
        <>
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
                    onSend(sticker.url, 'sticker')
                  }}
                  aria-label="Send sticker"
                  className="flex aspect-square items-center justify-center rounded-xl p-1 transition hover:bg-slate-100 dark:hover:bg-slate-700"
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
              Upload small PNGs, WEBPs or GIFs (max 1 MB) to use as stickers.
            </p>
          ) : null}
        </>
      ) : (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void loadGifs(query)
            }}
            className="mb-2 flex items-center gap-1.5"
          >
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search GIFs"
                aria-label="Search GIFs"
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2 text-xs text-slate-900 outline-none focus:border-brand-400 focus:bg-white dark:border-slate-700 dark:bg-slate-900/60 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={gifLoading}
              className="h-8 rounded-lg bg-brand-600 px-2.5 text-[11px] font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
            >
              Search
            </button>
          </form>

          {gifLoading ? (
            <div className="flex h-24 items-center justify-center text-slate-400">
              <Spinner className="h-5 w-5" />
            </div>
          ) : gifError ? (
            <p className="px-1 py-4 text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {gifError}
            </p>
          ) : (
            <div className="grid max-h-56 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-4">
              {gifs.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onSend(gif.url, 'gif')}
                  aria-label={gif.title || 'Send GIF'}
                  className="aspect-square overflow-hidden rounded-lg bg-slate-100 transition hover:opacity-85 dark:bg-slate-700"
                >
                  <img
                    src={gif.previewUrl}
                    alt={gif.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
          <p className="px-1 pb-0.5 pt-1.5 text-center text-[10px] text-slate-400">
            Powered by Giphy or Tenor
          </p>
        </>
      )}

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
