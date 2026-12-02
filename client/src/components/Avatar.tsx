import { useEffect, useState } from 'react'
import { avatarColor, initials } from '../lib/color'
import { cn } from '../lib/cn'

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface AvatarProps {
  name: string
  src?: string | null
  size?: Size
  className?: string
  online?: boolean
}

const SIZE_CLASSES: Record<Size, string> = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-2xl',
}

export function Avatar({ name, src, size = 'md', className, online }: AvatarProps) {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [src])

  const showImage = Boolean(src) && !broken

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white shadow-inner',
        SIZE_CLASSES[size],
        className,
      )}
      style={{ backgroundColor: avatarColor(name || '?') }}
    >
      {showImage ? (
        <img
          src={src ?? ''}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <span aria-hidden="true">{initials(name || '?')}</span>
      )}
      <span className="sr-only">{name}</span>
      {online ? (
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900" />
      ) : null}
    </span>
  )
}
