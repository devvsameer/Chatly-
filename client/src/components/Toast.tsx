import { useEffect } from 'react'
import { cn } from '../lib/cn'
import { useToastStore, type ToastItem } from '../store/toastStore'
import { AlertCircleIcon, CheckIcon, InfoIcon, XIcon } from './icons'

function ToastRow({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((state) => state.dismiss)

  useEffect(() => {
    const timeout = window.setTimeout(() => dismiss(item.id), item.kind === 'error' ? 6000 : 4000)
    return () => window.clearTimeout(timeout)
  }, [item.id, item.kind, dismiss])

  const Icon = item.kind === 'success' ? CheckIcon : item.kind === 'error' ? AlertCircleIcon : InfoIcon

  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium shadow-lg ring-1 animate-slide-up',
        item.kind === 'error'
          ? 'bg-rose-600 text-white ring-rose-500/40'
          : item.kind === 'success'
            ? 'bg-slate-900 text-white ring-slate-700/40 dark:bg-slate-800'
            : 'bg-white text-slate-800 ring-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700',
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1 leading-snug">{item.message}</span>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss"
        className="-mr-1 rounded-md p-0.5 opacity-70 transition hover:opacity-100"
      >
        <XIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts)

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 pt-[env(safe-area-inset-top)] sm:top-4"
    >
      {toasts.map((item) => (
        <ToastRow key={item.id} item={item} />
      ))}
    </div>
  )
}
