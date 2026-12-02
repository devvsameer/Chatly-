import { api } from './http'
import type { Message, MessagePage } from './types'

export function getMessages(
  chatId: string,
  options: { before?: string | null; limit?: number; signal?: AbortSignal } = {},
): Promise<MessagePage> {
  const params = new URLSearchParams()
  if (options.before) params.set('before', options.before)
  if (options.limit) params.set('limit', String(options.limit))
  const query = params.toString()
  return api<MessagePage>(`/chats/${chatId}/messages${query ? `?${query}` : ''}`, {
    signal: options.signal,
  })
}

export function editMessage(
  chatId: string,
  messageId: string,
  text: string,
): Promise<{ message: Message }> {
  return api<{ message: Message }>(`/chats/${chatId}/messages/${messageId}`, {
    method: 'PATCH',
    body: { text },
  })
}

export function deleteMessage(
  chatId: string,
  messageId: string,
): Promise<{ message: Message }> {
  return api<{ message: Message }>(`/chats/${chatId}/messages/${messageId}`, {
    method: 'DELETE',
  })
}
