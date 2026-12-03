import { Router } from 'express'
import { config } from '../config.js'
import { asyncHandler } from '../lib/asyncHandler.js'
import { AppError } from '../lib/errors.js'
import { gifQuerySchema } from '../lib/validation.js'

export const gifsRouter = Router()

interface GifDto {
  id: string
  title: string
  previewUrl: string
  url: string
}

interface GiphyImage {
  url?: string
}

interface GiphyItem {
  id?: string
  title?: string
  images?: {
    fixed_width?: GiphyImage
    original?: GiphyImage
  }
}

interface GiphyResponse {
  data?: GiphyItem[]
}

interface TenorFormat {
  url?: string
}

interface TenorItem {
  id?: string
  content_description?: string
  media_formats?: {
    gif?: TenorFormat
    tinygif?: TenorFormat
  }
}

interface TenorResponse {
  results?: TenorItem[]
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) {
    throw new AppError(502, 'GIF_PROVIDER_ERROR', 'The GIF service did not respond. Try again.')
  }
  return (await response.json()) as T
}

async function searchGiphy(query: string, limit: number): Promise<GifDto[]> {
  const base = query ? 'search' : 'trending'
  const params = new URLSearchParams({
    api_key: config.gifs.giphyKey,
    limit: String(limit),
    rating: 'pg-13',
    lang: 'en',
  })
  if (query) params.set('q', query)

  const data = await fetchJson<GiphyResponse>(
    `https://api.giphy.com/v1/gifs/${base}?${params.toString()}`,
  )
  return (data.data ?? [])
    .map((item) => ({
      id: item.id ?? '',
      title: item.title ?? 'GIF',
      previewUrl: item.images?.fixed_width?.url ?? item.images?.original?.url ?? '',
      url: item.images?.original?.url ?? '',
    }))
    .filter((item) => item.id && item.previewUrl && item.url)
}

async function searchTenor(query: string, limit: number): Promise<GifDto[]> {
  const base = query ? 'search' : 'featured'
  const params = new URLSearchParams({
    key: config.gifs.tenorKey,
    limit: String(limit),
    media_filter: 'gif,tinygif',
    contentfilter: 'medium',
  })
  if (query) params.set('q', query)

  const data = await fetchJson<TenorResponse>(
    `https://tenor.googleapis.com/v2/${base}?${params.toString()}`,
  )
  return (data.results ?? [])
    .map((item) => ({
      id: item.id ?? '',
      title: item.content_description ?? 'GIF',
      previewUrl: item.media_formats?.tinygif?.url ?? item.media_formats?.gif?.url ?? '',
      url: item.media_formats?.gif?.url ?? '',
    }))
    .filter((item) => item.id && item.previewUrl && item.url)
}

gifsRouter.get(
  '/search',
  asyncHandler(async (req, res) => {
    const { q, limit } = gifQuerySchema.parse(req.query)

    if (config.gifs.giphyKey) {
      res.json({ provider: 'giphy', gifs: await searchGiphy(q, limit) })
      return
    }
    if (config.gifs.tenorKey) {
      res.json({ provider: 'tenor', gifs: await searchTenor(q, limit) })
      return
    }

    throw new AppError(
      503,
      'GIF_NOT_CONFIGURED',
      'GIF search is not configured. Add GIPHY_API_KEY or TENOR_API_KEY to the server.',
    )
  }),
)
