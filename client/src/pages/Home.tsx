import { Link } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { MessageCircleIcon, PlusIcon, SettingsIcon, SmileIcon } from '../components/icons'

export function HomePage() {
  return (
    <div className="hidden h-full flex-1 flex-col items-center justify-center overflow-y-auto bg-slate-50 px-8 py-10 md:flex dark:bg-slate-950">
      <div className="max-w-md text-center">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-400 via-brand-600 to-sky-600 text-white shadow-2xl shadow-brand-600/25">
          <MessageCircleIcon className="h-11 w-11" strokeWidth={1.6} />
        </div>
        <h2 className="mt-7 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Welcome to Chatly
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Select a conversation on the left, or add a friend to start something new. Messages,
          photos and stickers arrive in real time.
        </p>

        <div className="mt-8 grid grid-cols-3 gap-3 text-center">
          {[
            { icon: PlusIcon, label: 'Find friends' },
            { icon: SmileIcon, label: 'Send stickers' },
            { icon: SettingsIcon, label: 'Make it yours' },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="rounded-2xl border border-slate-200 bg-white px-2 py-3.5 text-[11px] font-semibold text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <Icon className="mx-auto mb-2 h-5 w-5 text-brand-600 dark:text-brand-400" />
              {label}
            </div>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-400 dark:text-slate-500">
          <Logo size="sm" />
          <span>Your conversations stay between you and your friends.</span>
        </div>

        <Link
          to="/settings"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
        >
          Personalize your chat theme
        </Link>
      </div>
    </div>
  )
}
