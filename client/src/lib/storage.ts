import type { AppTheme } from '../api/types'

const TOKEN_KEY = 'chatly.token'
const THEME_KEY = 'chatly.theme'
const ROUTE_KEY = 'chatly.lastRoute'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Ignore storage failures (private mode).
  }
}

export function getCachedTheme(): AppTheme {
  try {
    const value = localStorage.getItem(THEME_KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // Ignore.
  }
  return 'system'
}

export function setCachedTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Ignore.
  }
}

export function getLastRoute(): string | null {
  try {
    const route = localStorage.getItem(ROUTE_KEY)
    if (route && route.startsWith('/')) return route
  } catch {
    // Ignore.
  }
  return null
}

export function setLastRoute(route: string | null): void {
  try {
    if (route) localStorage.setItem(ROUTE_KEY, route)
    else localStorage.removeItem(ROUTE_KEY)
  } catch {
    // Ignore.
  }
}
