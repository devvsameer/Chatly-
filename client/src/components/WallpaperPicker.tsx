import { useRef, useState } from 'react'
import { uploadImage } from '../api/upload'
import { errorMessage } from '../lib/errors'
import { toast } from '../store/toastStore'
import { Button } from './Button'
import { ImageCropper } from './ImageCropper'
import { ImageIcon, TrashIcon } from './icons'
import { Spinner } from './Spinner'

interface WallpaperPickerProps {
  hasWallpaper: boolean
  onUploaded: (url: string) => Promise<void>
  onRemove: () => void
  disabled?: boolean
}

export function WallpaperPicker({
  hasWallpaper,
  onUploaded,
  onRemove,
  disabled = false,
}: WallpaperPickerProps) {
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleCrop = async (blob: Blob) => {
    setBusy(true)
    try {
      const url = await uploadImage(blob, 'wallpaper', 'wallpaper.jpg')
      await onUploaded(url)
      setPendingFile(null)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) {
            if (file.size > 5 * 1024 * 1024) {
              toast.error('Wallpapers must be 5 MB or smaller')
            } else {
              setPendingFile(file)
            }
          }
          event.target.value = ''
        }}
      />

      <Button
        variant="secondary"
        size="sm"
        disabled={disabled || busy}
        onClick={() => fileRef.current?.click()}
      >
        {busy ? <Spinner className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
        {hasWallpaper ? 'Change wallpaper' : 'Upload wallpaper'}
      </Button>

      {hasWallpaper ? (
        <Button variant="ghost" size="sm" onClick={onRemove} disabled={disabled || busy}>
          <TrashIcon className="h-4 w-4" />
          Remove
        </Button>
      ) : null}

      <p className="w-full text-[11px] text-slate-400 dark:text-slate-500">
        Upload a photo and crop it to a 9:16 portrait wallpaper.
      </p>

      {pendingFile ? (
        <ImageCropper
          file={pendingFile}
          aspect={9 / 16}
          outputWidth={1080}
          title="Crop chat wallpaper"
          busy={busy}
          onCancel={() => setPendingFile(null)}
          onDone={(blob) => void handleCrop(blob)}
        />
      ) : null}
    </div>
  )
}
