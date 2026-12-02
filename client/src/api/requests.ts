import { api } from './http'
import type { IncomingRequest } from './types'

export function sendRequest(username: string): Promise<{ request: { id: string; createdAt: string } }> {
  return api<{ request: { id: string; createdAt: string } }>('/requests', {
    method: 'POST',
    body: { username },
  })
}

export function listIncomingRequests(): Promise<{ requests: IncomingRequest[] }> {
  return api<{ requests: IncomingRequest[] }>('/requests/incoming')
}

export function acceptRequest(id: string): Promise<{ chat: import('./types').ChatSummary }> {
  return api<{ chat: import('./types').ChatSummary }>(`/requests/${id}/accept`, { method: 'POST' })
}

export function declineRequest(id: string): Promise<{ ok: boolean }> {
  return api<{ ok: boolean }>(`/requests/${id}/decline`, { method: 'POST' })
}
