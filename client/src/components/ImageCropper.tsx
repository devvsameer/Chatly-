import { useEffect, useRef, useState } from 'react'
import { cropImage, loadImageFromFile } from '../lib/image'
import { errorMessage } from '../lib/errors'
import { Button } from './Button'
import { Modal } from './Modal'
import { Spinner } from './Spinner'

interface ImageCropperProps {
  file: File
  aspect: number
  outputWidth: number
  title: string
  busy?: boolean
  onCancel: () => void
  onDone: (blob: Blob) => void
}

interface DragState {
  startX: number
  startY: number
  offsetX: number
  offsetY: number
}

export function ImageCropper({
  file,
  aspect,
  outputWidth,
  title,
  busy = false,
  onCancel,
  onDone,
}: ImageCropperProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [saving, setSaving] = useState(false)

  const boxRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    let active = true
    setImage(null)
    setError(null)
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    loadImageFromFile(file)
      .then((loaded) => {
        if (active) setImage(loaded)
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError))
      })
    return () => {
      active = false
    }
  }, [file])

  useEffect(() => {
    const element = boxRef.current
    if (!element) return
    const update = () => {
      setBox({ width: element.clientWidth, height: element.clientHeight })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const clampOffset = (x: number, y: number, nextZoom: number) => {
    if (!image) return { x: 0, y: 0 }
    const baseScale = Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight)
    const scale = baseScale * nextZoom
    const displayWidth = image.naturalWidth * scale
    const displayHeight = image.naturalHeight * scale
    const maxX = Math.max(0, (displayWidth - box.width) / 2)
    const maxY = Math.max(0, (displayHeight - box.height) / 2)
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    }
  }

  const displayScale =
    image && box.width > 0
      ? Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight) * zoom
      : 0

  const save = async () => {
    if (!image || box.width === 0) return
    setSaving(true)
    setError(null)
    try {
      const blob = await cropImage(image, {
        boxWidth: box.width,
        boxHeight: box.height,
        zoom,
        offsetX: offset.x,
        offsetY: offset.y,
        outputWidth,
        outputType: 'image/jpeg',
        quality: 0.9,
      })
      onDone(blob)
    } catch (cropError) {
      setError(errorMessage(cropError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onCancel}
      title={title}
      description="Drag to reposition and pinch or slide to zoom."
      dismissible={!saving && !busy}
      className="sm:max-w-lg"
    >
      <div className="bg-slate-950 px-4 py-4">
        <div
          ref={boxRef}
          className="relative mx-auto touch-none select-none overflow-hidden rounded-xl bg-slate-900"
          style={{
            aspectRatio: String(aspect),
            width: '100%',
            maxWidth: aspect < 1 ? '15rem' : '21rem',
          }}
          onPointerDown={(event) => {
            if (!image) return
            event.currentTarget.setPointerCapture(event.pointerId)
            dragRef.current = {
              startX: event.clientX,
              startY: event.clientY,
              offsetX: offset.x,
              offsetY: offset.y,
            }
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current
            if (!drag || !image) return
            setOffset(
              clampOffset(
                drag.offsetX + (event.clientX - drag.startX),
                drag.offsetY + (event.clientY - drag.startY),
                zoom,
              ),
            )
          }}
          onPointerUp={() => {
            dragRef.current = null
          }}
          onPointerCancel={() => {
            dragRef.current = null
          }}
        >
          {image && previewUrl && box.width > 0 ? (
            <img
              src={previewUrl}
              alt="Crop preview"
              draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
              style={{
                width: image.naturalWidth * displayScale,
                height: image.naturalHeight * displayScale,
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-slate-400">
              {error ? <span className="px-4 text-center text-xs">{error}</span> : <Spinner className="h-6 w-6" />}
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 border border-white/30" />
          <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/15" />
          <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/15" />
          <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/15" />
          <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/15" />
        </div>

        <div className="mx-auto mt-4 flex max-w-xs items-center gap-3">
          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(event) => {
              const value = Number(event.target.value)
              setZoom(value)
              setOffset((current) => clampOffset(current.x, current.y, value))
            }}
            aria-label="Zoom"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-700 accent-brand-500"
          />
          <span className="w-8 text-right text-[10px] font-semibold text-slate-400">
            {zoom.toFixed(1)}×
          </span>
        </div>
      </div>

      {error && image ? (
        <p role="alert" className="px-5 pt-3 text-xs font-medium text-rose-500">
          {error}
        </p>
      ) : null}

      <div className="flex gap-2 px-5 py-4">
        <Button variant="secondary" className="flex-1" onClick={onCancel} disabled={saving || busy}>
          Cancel
        </Button>
        <Button
          className="flex-1"
          onClick={() => void save()}
          loading={saving || busy}
          disabled={!image || Boolean(error)}
        >
          Use photo
        </Button>
      </div>
    </Modal>
  )
}
