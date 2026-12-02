import { api } from './http'
import type { Me, PublicUser, Settings, UserProfileResponse } from './types'

export function getMe(): Promise<{ user: Me }> {
  return api<{ user: Me }>('/me')
}

export interface UpdateMeInput {
  username?: string
  displayName?: string
  avatarUrl?: string | null
  settings?: Partial<Settings>
}

export function updateMe(input: UpdateMeInput): Promise<{ user: Me }> {
  return api<{ user: Me }>('/me', { method: 'PATCH', body: input })
}

export function searchUsers(username: string): Promise<{ user: PublicUser }> {
  return api<{ user: PublicUser }>(`/users/search?username=${encodeURIComponent(username)}`)
}

export function getUserProfile(username: string): Promise<UserProfileResponse> {
  return api<UserProfileResponse>(`/users/${encodeURIComponent(username)}`)
}
