import { create } from 'zustand'
import * as authApi from '../api/auth'
import { getMe } from '../api/users'
import type { Me } from '../api/types'
import { getToken, setToken, setLastRoute } from '../lib/storage'
import { errorMessage } from '../lib/errors'
import { ApiError } from '../api/http'
import { useThemeStore } from './themeStore'
import { connectSocket, disconnectSocket } from '../socket'

type Status = 'loading' | 'anon' | 'authed' | 'error'

interface AuthState {
  user: Me | null
  token: string | null
  status: Status
  bootError: string | null
  bootstrap: () => Promise<void>
  login: (username: string, password: string) => Promise<void>
  signup: (username: string, password: string, displayName?: string) => Promise<void>
  logout: () => void
  setUser: (user: Me) => void
  patchUser: (patch: Partial<Me>) => void
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  token: getToken(),
  status: 'loading',
  bootError: null,

  bootstrap: async () => {
    const token = getToken()
    set({ status: 'loading', bootError: null })
    if (!token) {
      set({ status: 'anon', user: null, token: null })
      return
    }
    try {
      const { user } = await getMe()
      useThemeStore.getState().setTheme(user.settings.appTheme)
      connectSocket()
      set({ user, token, status: 'authed' })
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 400)) {
        setToken(null)
        set({ user: null, token: null, status: 'anon' })
        return
      }
      set({ status: 'error', bootError: errorMessage(error) })
    }
  },

  login: async (username, password) => {
    const { token, user } = await authApi.login(username, password)
    setToken(token)
    useThemeStore.getState().setTheme(user.settings.appTheme)
    set({ user, token, status: 'authed' })
    connectSocket()
  },

  signup: async (username, password, displayName) => {
    const { token, user } = await authApi.signup(username, password, displayName)
    setToken(token)
    useThemeStore.getState().setTheme(user.settings.appTheme)
    set({ user, token, status: 'authed' })
    connectSocket()
  },

  logout: () => {
    setToken(null)
    setLastRoute(null)
    disconnectSocket()
    set({ user: null, token: null, status: 'anon' })
  },

  setUser: (user) => {
    set({ user, token: get().token })
  },

  patchUser: (patch) => {
    const current = get().user
    if (!current) return
    set({ user: { ...current, ...patch } })
  },
}))
