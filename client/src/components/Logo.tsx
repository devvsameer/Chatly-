import { MessageCircleIcon } from './icons'
import { cn } from '../lib/cn'

interface LogoProps {
  size?: 'sm' | 'md' | 'lg'
  withWordmark?: boolean
  className?: string
}

const BOX: Record<NonNullable<LogoProps['size']>, string> = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-12 w-12 rounded-2xl',
}

const ICON: Record<NonNullable<LogoProps['size']>, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
}

export function Logo({ size = 'md', withWordmark = false, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center bg-gradient-to-br from-brand-400 via-brand-600 to-sky-600 text-white shadow-lg shadow-brand-600/25',
          BOX[size],
        )}
      >
        <MessageCircleIcon className={ICON[size]} strokeWidth={2.2} />
      </span>
      {withWordmark ? (
        <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Chatly
        </span>
      ) : null}
    </span>
  )
}
