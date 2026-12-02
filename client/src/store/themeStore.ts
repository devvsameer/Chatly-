import { create } from 'zustand'
import type { AppTheme } from '../api/types'
import { getCachedTheme, setCachedTheme } from '../lib/storage'

export function prefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

export function applyThemeClass(theme: AppTheme): void {
  const dark = theme === 'dark' || (theme === 'system' && prefersDark())
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

interface ThemeState {
  theme: AppTheme
  /** Applies a theme locally (DOM + cache). Server persistence is done by the caller. */
  setTheme: (theme: AppTheme) => void
}

export const useThemeStore = create<ThemeState>()((set) => ({
  theme: getCachedTheme(),
  setTheme: (theme) => {
    setCachedTheme(theme)
    applyThemeClass(theme)
    set({ theme })
  },
}))

if (typeof window !== 'undefined') {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', () => {
    if (useThemeStore.getState().theme === 'system') applyThemeClass('system')
  })
}

applyThemeClass(useThemeStore.getState().theme)
