import { api } from './http'
import type { Me } from './types'

interface AuthResponse {
  token: string
  user: Me
}

export function login(username: string, password: string): Promise<AuthResponse> {
  return api<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { username, password },
    auth: false,
  })
}

export function signup(
  username: string,
  password: string,
  displayName?: string,
): Promise<AuthResponse> {
  return api<AuthResponse>('/auth/signup', {
    method: 'POST',
    body: { username, password, displayName: displayName || undefined },
    auth: false,
  })
}
