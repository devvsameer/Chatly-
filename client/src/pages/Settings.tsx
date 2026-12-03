import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { AppTheme, Settings as UserSettings } from '../api/types'
import { DEFAULT_SETTINGS } from '../api/types'
import { updateMe } from '../api/users'
import { uploadImage } from '../api/upload'
import { ApiError } from '../api/http'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { ImageCropper } from '../components/ImageCropper'
import { MobileMenuButton } from '../components/MobileMenuButton'
import { ThemePicker } from '../components/ThemePicker'
import { WallpaperPicker } from '../components/WallpaperPicker'
import {
  ArrowLeftIcon,
  CameraIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
  UserIcon,
} from '../components/icons'
import { cn } from '../lib/cn'
import { errorMessage } from '../lib/errors'
import { useAuthStore } from '../store/authStore'
import { useChatStore } from '../store/chatStore'
import { useThemeStore } from '../store/themeStore'
import { toast } from '../store/toastStore'

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/

const THEME_OPTIONS: Array<{ value: AppTheme; label: string; icon: typeof SunIcon }> = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon },
]

function Card({
  title,
  description,
  icon,
  children,
}: {
  title: string
  description?: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
          {icon}
        </span>
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  )
}

export function SettingsPage() {
  const me = useAuthStore((state) => state.user)
  const theme = useThemeStore((state) => state.theme)
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState(me?.displayName ?? '')
  const [username, setUsername] = useState(me?.username ?? '')
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const [themeBusy, setThemeBusy] = useState(false)

  const bgTimer = useRef<number | null>(null)
  const bubbleTimer = useRef<number | null>(null)
  const lastGoodSettings = useRef<UserSettings | null>(null)

  useEffect(() => {
    const current = useAuthStore.getState().user
    if (!current) return
    setDisplayName(current.displayName)
    setUsername(current.username)
  }, [me?.displayName, me?.username])

  useEffect(() => {
    return () => {
      if (bgTimer.current) window.clearTimeout(bgTimer.current)
      if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current)
    }
  }, [])

  if (!me) return null

  const settings = me.settings
  const profileDirty = displayName.trim() !== me.displayName || username.trim().toLowerCase() !== me.username

  const syncProfile = (user: { id: string; username: string; displayName: string; avatarUrl: string | null }) => {
    useChatStore.getState().profileUpdated({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    })
  }

  const persistSettings = async (patch: Partial<UserSettings>) => {
    try {
      const { user } = await updateMe({ settings: patch })
      useAuthStore.getState().setUser(user)
      lastGoodSettings.current = user.settings
    } catch (error) {
      toast.error(errorMessage(error))
      const fallback = lastGoodSettings.current
      if (fallback) {
        const current = useAuthStore.getState().user
        if (current) useAuthStore.getState().setUser({ ...current, settings: fallback })
      }
    }
  }

  const applyLocal = (next: UserSettings) => {
    const current = useAuthStore.getState().user
    if (!current) return
    useAuthStore.getState().setUser({ ...current, settings: next })
  }

  const updateChatBg = (bg: UserSettings['chatBg']) => {
    const current = useAuthStore.getState().user
    if (!current) return
    lastGoodSettings.current ??= current.settings
    applyLocal({ ...current.settings, chatBg: bg })
    if (bgTimer.current) window.clearTimeout(bgTimer.current)
    bgTimer.current = window.setTimeout(() => {
      bgTimer.current = null
      void persistSettings({ chatBg: bg })
    }, 400)
  }

  const updateBubbleColor = (color: string) => {
    const current = useAuthStore.getState().user
    if (!current) return
    lastGoodSettings.current ??= current.settings
    applyLocal({ ...current.settings, bubbleColor: color })
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current)
    bubbleTimer.current = window.setTimeout(() => {
      bubbleTimer.current = null
      void persistSettings({ bubbleColor: color })
    }, 400)
  }

  const resetTheme = () => {
    const current = useAuthStore.getState().user
    if (!current) return
    if (bgTimer.current) window.clearTimeout(bgTimer.current)
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current)
    lastGoodSettings.current ??= current.settings
    applyLocal({
      ...current.settings,
      chatBg: { ...DEFAULT_SETTINGS.chatBg },
      bubbleColor: DEFAULT_SETTINGS.bubbleColor,
    })
    void persistSettings({
      chatBg: { ...DEFAULT_SETTINGS.chatBg },
      bubbleColor: DEFAULT_SETTINGS.bubbleColor,
    })
  }

  const saveProfile = async () => {
    const nextName = displayName.trim()
    const nextUsername = username.trim().toLowerCase()
    let invalid = false
    if (!nextName) {
      setNameError('Display name is required')
      invalid = true
    } else {
      setNameError(null)
    }
    if (!USERNAME_REGEX.test(nextUsername)) {
      setUsernameError('Use 3–20 lowercase letters, numbers or underscores')
      invalid = true
    } else {
      setUsernameError(null)
    }
    if (invalid) return

    setSavingProfile(true)
    try {
      const { user } = await updateMe({ displayName: nextName, username: nextUsername })
      useAuthStore.getState().setUser(user)
      setDisplayName(user.displayName)
      setUsername(user.username)
      syncProfile(user)
      toast.success('Profile updated')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'USERNAME_TAKEN') {
        setUsernameError('That username is already taken')
      } else {
        toast.error(errorMessage(error))
      }
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarCrop = async (blob: Blob) => {
    setAvatarBusy(true)
    try {
      const url = await uploadImage(blob, 'avatar', 'avatar.jpg')
      const { user } = await updateMe({ avatarUrl: url })
      useAuthStore.getState().setUser(user)
      syncProfile(user)
      setAvatarFile(null)
      toast.success('Profile photo updated')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setAvatarBusy(false)
    }
  }

  const changeTheme = async (next: AppTheme) => {
    if (next === theme) return
    const current = useAuthStore.getState().user
    if (!current) return
    const previous = current.settings.appTheme

    useThemeStore.getState().setTheme(next)
    useAuthStore.getState().patchUser({
      settings: { ...current.settings, appTheme: next },
    })
    setThemeBusy(true)
    try {
      const { user } = await updateMe({ settings: { appTheme: next } })
      useAuthStore.getState().setUser(user)
    } catch (error) {
      useThemeStore.getState().setTheme(previous)
      useAuthStore.getState().patchUser({
        settings: { ...current.settings, appTheme: previous },
      })
      toast.error(errorMessage(error))
    } finally {
      setThemeBusy(false)
    }
  }

  const onLogout = () => {
    useAuthStore.getState().logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 dark:bg-slate-950">
      <header className="z-10 flex shrink-0 items-center gap-1.5 border-b border-slate-200 bg-white/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <MobileMenuButton />
        <Link
          to="/"
          aria-label="Back to chats"
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <Avatar
          name={me.displayName}
          src={me.avatarUrl}
          size="sm"
          className="ml-auto mr-1"
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-2xl space-y-4 px-3 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-6">
          <Card
            title="Profile"
            description="This is how friends see you in chats."
            icon={<UserIcon className="h-4.5 w-4.5" />}
          >
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar name={me.displayName} src={me.avatarUrl} size="xl" />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarBusy}
                  aria-label="Change profile photo"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white shadow-md ring-2 ring-white transition hover:bg-brand-700 disabled:opacity-60 dark:ring-slate-900"
                >
                  <CameraIcon className="h-4 w-4" />
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) {
                      if (file.size > 2 * 1024 * 1024) {
                        toast.error('Profile photos must be 2 MB or smaller')
                      } else {
                        setAvatarFile(file)
                      }
                    }
                    event.target.value = ''
                  }}
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Profile photo
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  JPG, PNG or WEBP, cropped square. {avatarBusy ? 'Uploading…' : 'Max 2 MB.'}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Display name
                </span>
                <input
                  value={displayName}
                  onChange={(event) => {
                    setDisplayName(event.target.value)
                    setNameError(null)
                  }}
                  maxLength={40}
                  className={cn(
                    'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white',
                    nameError && 'border-rose-400',
                  )}
                  placeholder="Your name"
                />
                {nameError ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{nameError}</p>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Username
                </span>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    @
                  </span>
                  <input
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value.replace(/\s/g, ''))
                      setUsernameError(null)
                    }}
                    maxLength={20}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={cn(
                      'h-10 w-full rounded-xl border border-slate-200 bg-white pl-7 pr-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white',
                      usernameError && 'border-rose-400',
                    )}
                    placeholder="username"
                  />
                </div>
                {usernameError ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{usernameError}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-400">Friends can find you by this.</p>
                )}
              </label>
            </div>

            <div className="mt-4 flex justify-end">
              <Button
                size="sm"
                onClick={() => void saveProfile()}
                loading={savingProfile}
                disabled={!profileDirty}
              >
                Save profile
              </Button>
            </div>
          </Card>

          <Card
            title="Chat theme"
            description="Your background and bubble color are private to you and sync across devices."
            icon={<PaletteIcon className="h-4.5 w-4.5" />}
          >
            <ThemePicker
              settings={settings}
              onChangeChatBg={updateChatBg}
              onChangeBubbleColor={updateBubbleColor}
              onReset={resetTheme}
            />

            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">Wallpaper</p>
              <WallpaperPicker
                hasWallpaper={settings.chatBg.kind === 'image'}
                onUploaded={async (url) => {
                  const current = useAuthStore.getState().user
                  if (!current) return
                  updateChatBg({
                    kind: 'image',
                    url,
                    color: current.settings.chatBg.color,
                  })
                }}
                onRemove={() => {
                  const current = useAuthStore.getState().user
                  if (!current) return
                  updateChatBg({ kind: 'solid', color: current.settings.chatBg.color, url: null })
                }}
              />
            </div>
          </Card>

          <Card
            title="App theme"
            description="Applies to this app on every device you sign in to."
            icon={<SunIcon className="h-4.5 w-4.5" />}
          >
            <div role="group" aria-label="App theme" className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => void changeTheme(value)}
                  disabled={themeBusy}
                  aria-pressed={theme === value}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-semibold transition disabled:opacity-60',
                    theme === value
                      ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-500 dark:bg-brand-950/50 dark:text-brand-200'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800',
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] text-slate-400 dark:text-slate-500">
              System follows your device's light/dark setting automatically.
            </p>
          </Card>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Account</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Signed in as <span className="font-semibold">@{me.username}</span>
            </p>
            <Button variant="danger" className="mt-4 w-full sm:w-auto" onClick={onLogout}>
              <LogOutIcon className="h-4 w-4" />
              Log out
            </Button>
          </section>

          <p className="pb-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
            Chatly · Messages are delivered in real time.
          </p>
        </div>
      </div>

      {avatarFile ? (
        <ImageCropper
          file={avatarFile}
          aspect={1}
          outputWidth={512}
          title="Crop profile photo"
          busy={avatarBusy}
          onCancel={() => setAvatarFile(null)}
          onDone={(blob) => void handleAvatarCrop(blob)}
        />
      ) : null}
    </div>
  )
}
