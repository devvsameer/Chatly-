import type { ReactNode } from 'react'
import { Avatar } from './Avatar'
import { Logo } from './Logo'
import { ReadTicks } from './ReadTicks'

interface AuthShellProps {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[1.05fr_1fr] dark:bg-slate-950">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-sky-600/20 blur-3xl"
        />

        <div className="relative flex items-center gap-2.5">
          <Logo size="md" />
          <span className="text-xl font-extrabold tracking-tight">Chatly</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-[1.15] tracking-tight">
            Conversations that feel
            <span className="bg-gradient-to-r from-brand-300 to-sky-300 bg-clip-text text-transparent">
              {' '}
              instant.
            </span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Message your people in real time, share photos and stickers, and know the moment your
            message lands — on every device.
          </p>

          <div className="mt-10 space-y-3">
            <div className="ml-0 flex max-w-[19rem] items-end gap-2">
              <Avatar name="Maya Chen" size="sm" className="mb-1" />
              <div className="rounded-2xl rounded-bl-md bg-white/10 px-4 py-2.5 text-sm text-slate-100 ring-1 ring-white/10 backdrop-blur">
                Are we still on for coffee? ☕
              </div>
            </div>
            <div className="ml-auto flex max-w-[19rem] flex-col items-end">
              <div className="rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white shadow-lg shadow-brand-900/30">
                Obviously. 4pm? <span className="ml-1 text-[10px] text-white/70">14:02</span>
                <span className="ml-1 inline-flex align-middle">
                  <ReadTicks status="read" />
                </span>
              </div>
            </div>
            <div className="ml-0 flex max-w-[16rem] items-end gap-2">
              <Avatar name="Maya Chen" size="sm" className="mb-1" />
              <div className="rounded-2xl rounded-bl-md bg-white/10 px-4 py-2.5 text-sm text-slate-100 ring-1 ring-white/10 backdrop-blur">
                Perfect. See you there!
              </div>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          Private by default · No ads · Your chats, your devices
        </p>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-8 sm:px-8 lg:justify-center lg:py-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Logo size="sm" />
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              Chatly
            </span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>

          <div className="mt-7">{children}</div>
          <div className="mt-6 text-sm text-slate-500 dark:text-slate-400">{footer}</div>
        </div>
      </main>
    </div>
  )
}
