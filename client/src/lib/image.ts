export interface CropOptions {
  boxWidth: number
  boxHeight: number
  zoom: number
  offsetX: number
  offsetY: number
  outputWidth: number
  outputType?: string
  quality?: number
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image'))
    }
    image.src = url
  })
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load that image'))
    image.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not process that image'))
      },
      type,
      quality,
    )
  })
}

/** Resizes an image so its longest side is <= maxSize, preserving aspect ratio. */
export async function compressImage(
  file: File,
  maxSize = 1280,
  quality = 0.8,
): Promise<File> {
  // Never re-encode GIFs (it would drop the animation).
  if (file.type === 'image/gif' || !file.type.startsWith('image/')) return file

  const image = await loadImageFromFile(file)
  const largest = Math.max(image.naturalWidth, image.naturalHeight)
  if (largest <= maxSize && file.size < 900_000) return file

  const scale = Math.min(1, maxSize / largest)
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return file
  context.drawImage(image, 0, 0, width, height)

  const outputType = file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg'
  const blob = await canvasToBlob(canvas, outputType, quality)
  if (blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + guessExtension(outputType), {
    type: outputType,
  })
}

function guessExtension(type: string): string {
  if (type === 'image/png') return '.png'
  if (type === 'image/webp') return '.webp'
  return '.jpg'
}

/**
 * Crops the visible area of a "cover"-fitted image inside a crop box.
 * `offsetX`/`offsetY` are the translation (in CSS px) from the centered position.
 */
export async function cropImage(image: HTMLImageElement, options: CropOptions): Promise<Blob> {
  const { boxWidth, boxHeight, zoom, offsetX, offsetY, outputWidth } = options
  const outputType = options.outputType ?? 'image/jpeg'
  const quality = options.quality ?? 0.9

  const baseScale = Math.max(boxWidth / image.naturalWidth, boxHeight / image.naturalHeight)
  const scale = baseScale * zoom

  const cropWidth = Math.min(image.naturalWidth, boxWidth / scale)
  const cropHeight = Math.min(image.naturalHeight, boxHeight / scale)

  const maxOffsetX = Math.max(0, (image.naturalWidth * scale - boxWidth) / 2)
  const maxOffsetY = Math.max(0, (image.naturalHeight * scale - boxHeight) / 2)
  const dx = Math.max(-maxOffsetX, Math.min(maxOffsetX, offsetX))
  const dy = Math.max(-maxOffsetY, Math.min(maxOffsetY, offsetY))

  const sourceX = (image.naturalWidth - cropWidth) / 2 - dx / scale
  const sourceY = (image.naturalHeight - cropHeight) / 2 - dy / scale

  const aspect = boxWidth / boxHeight
  const outputHeight = Math.round(outputWidth / aspect)

  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = outputHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, outputWidth, outputHeight)
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    image,
    Math.max(0, sourceX),
    Math.max(0, sourceY),
    cropWidth,
    cropHeight,
    0,
    0,
    outputWidth,
    outputHeight,
  )

  return canvasToBlob(canvas, outputType, quality)
}
