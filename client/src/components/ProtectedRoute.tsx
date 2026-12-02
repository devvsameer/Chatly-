import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { Spinner } from './Spinner'

export function FullPageLoader({ label = 'Loading Chatly' }: { label?: string }) {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/25">
        <Spinner className="h-6 w-6" label={label} />
      </div>
      <p className="text-sm font-medium">{label}…</p>
    </div>
  )
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()

  if (status === 'loading') return <FullPageLoader />
  if (status === 'error') return <FullPageLoader label="Connecting to the server" />
  if (status === 'anon') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}
