import { api } from './http'

export type UploadKind = 'avatar' | 'wallpaper' | 'chat' | 'sticker'

export function uploadImage(file: File | Blob, kind: UploadKind, filename = 'upload.jpg'): Promise<string> {
  const formData = new FormData()
  formData.append('file', file, file instanceof File ? file.name : filename)
  return api<{ url: string }>(`/upload?kind=${kind}`, { method: 'POST', formData }).then(
    (result) => result.url,
  )
}
