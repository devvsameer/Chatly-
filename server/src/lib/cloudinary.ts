import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { v2 as cloudinary, type UploadApiErrorResponse, type UploadApiResponse } from 'cloudinary'
import { config } from '../config.js'
import { AppError } from './errors.js'

if (config.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  })
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
}

/** Uploads an image buffer to Cloudinary, or to ./uploads when Cloudinary is not configured. */
export async function uploadImage(
  buffer: Buffer,
  folder: 'avatars' | 'wallpapers' | 'chat' | 'stickers',
  mime: string,
): Promise<string> {
  if (config.cloudinary.enabled) {
    return new Promise<string>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `chatly/${folder}`, resource_type: 'image' },
        (error: UploadApiErrorResponse | undefined, result: UploadApiResponse | undefined) => {
          if (error || !result) {
            reject(new AppError(502, 'UPLOAD_FAILED', 'Could not upload the image. Try again.'))
            return
          }
          resolve(result.secure_url)
        },
      )
      stream.end(buffer)
    })
  }

  const extension = EXTENSIONS[mime]
  if (!extension) throw new AppError(400, 'UNSUPPORTED_TYPE', 'Unsupported image type')

  const directory = path.resolve(process.cwd(), 'uploads', folder)
  await mkdir(directory, { recursive: true })
  const filename = `${randomUUID()}.${extension}`
  await writeFile(path.join(directory, filename), buffer)
  return `${config.serverUrl}/uploads/${folder}/${filename}`
}

export function mimeFromFilename(filename: string): string {
  const extension = path.extname(filename).slice(1).toLowerCase()
  return MIME_BY_EXTENSION[extension] ?? 'application/octet-stream'
}
