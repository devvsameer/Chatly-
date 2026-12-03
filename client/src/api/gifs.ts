import { api } from './http'
import type { Gif } from './types'

export function searchGifs(query: string): Promise<{ provider: string; gifs: Gif[] }> {
  const params = new URLSearchParams()
  if (query.trim()) params.set('q', query.trim())
  return api<{ provider: string; gifs: Gif[] }>(`/gifs/search?${params.toString()}`)
}
