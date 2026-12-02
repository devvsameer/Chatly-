import { api } from './http'
import type { ChatSummary } from './types'

export function listChats(): Promise<{ chats: ChatSummary[] }> {
  return api<{ chats: ChatSummary[] }>('/chats')
}

export function markChatRead(chatId: string): Promise<{ ok: boolean; upTo: string }> {
  return api<{ ok: boolean; upTo: string }>(`/chats/${chatId}/read`, { method: 'POST' })
}
