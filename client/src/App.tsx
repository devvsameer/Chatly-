import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Button } from './components/Button'
import { FullPageLoader, ProtectedRoute } from './components/ProtectedRoute'
import { Toaster } from './components/Toast'
import { Logo } from './components/Logo'
import { AlertCircleIcon } from './components/icons'
import { AppLayout } from './pages/AppLayout'
import { ChatPage } from './pages/Chat'
import { HomePage } from './pages/Home'
import { LoginPage } from './pages/Login'
import { ProfilePage } from './pages/Profile'
import { SettingsPage } from './pages/Settings'
import { SignupPage } from './pages/Signup'
import { useAuthStore } from './store/authStore'

function BootErrorScreen() {
  const bootError = useAuthStore((state) => state.bootError)
  const bootstrap = useAuthStore((state) => state.bootstrap)

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-6 text-center dark:bg-slate-950">
      <Logo size="lg" />
      <div className="mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
        <AlertCircleIcon className="h-7 w-7" />
      </div>
      <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
        Can't reach the server
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        {bootError ?? 'The server did not respond.'} If this is a hosted free instance it may be
        waking up — try again in a few seconds.
      </p>
      <Button className="mt-6" onClick={() => void bootstrap()}>
        Try again
      </Button>
    </div>
  )
}

export function App() {
  const status = useAuthStore((state) => state.status)
  const bootstrap = useAuthStore((state) => state.bootstrap)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  if (status === 'loading') return <FullPageLoader />
  if (status === 'error') return <BootErrorScreen />

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="chat/:chatId" element={<ChatPage />} />
          <Route path="user/:username" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
