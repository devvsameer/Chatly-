import { api } from './http'
import type { Sticker } from './types'

export function listStickers(): Promise<{ stickers: Sticker[] }> {
  return api<{ stickers: Sticker[] }>('/stickers')
}

export function uploadSticker(file: File): Promise<{ sticker: Sticker }> {
  const formData = new FormData()
  formData.append('file', file)
  return api<{ sticker: Sticker }>('/stickers', { method: 'POST', formData })
}

export function deleteSticker(id: string): Promise<{ ok: boolean }> {
  return api<{ ok: boolean }>(`/stickers/${id}`, { method: 'DELETE' })
}
