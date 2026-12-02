import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../lib/cn'

export interface ContextMenuItem {
  id: string
  label: string
  icon?: ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
}

interface ContextMenuProps {
  x: number
  y: number
  items: ContextMenuItem[]
  onClose: () => void
  label?: string
}

const MARGIN = 8

/**
 * Cursor-anchored menu used for right-click actions. Rendered in a portal so it is
 * never clipped by the chat scroller, and clamped to stay inside the viewport.
 */
export function ContextMenu({ x, y, items, onClose, label = 'Actions' }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)

  useLayoutEffect(() => {
    const element = menuRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const maxLeft = Math.max(MARGIN, window.innerWidth - rect.width - MARGIN)
    const maxTop = Math.max(MARGIN, window.innerHeight - rect.height - MARGIN)
    setPosition({
      left: Math.min(Math.max(x, MARGIN), maxLeft),
      top: Math.min(Math.max(y, MARGIN), maxTop),
    })
  }, [x, y])

  useEffect(() => {
    if (!position) return
    const first = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
    first?.focus({ preventScroll: true })
  }, [position])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    const close = () => onClose()

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [onClose])

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const buttons = [
      ...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []),
    ]
    if (buttons.length === 0) return
    event.preventDefault()
    const activeIndex = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Home') {
      buttons[0].focus()
      return
    }
    if (event.key === 'End') {
      buttons[buttons.length - 1].focus()
      return
    }
    const step = event.key === 'ArrowDown' ? 1 : -1
    const next = activeIndex === -1 ? 0 : (activeIndex + step + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      onKeyDown={onMenuKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      style={{
        left: position?.left ?? x,
        top: position?.top ?? y,
        visibility: position ? 'visible' : 'hidden',
      }}
      className="fixed z-[80] min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-2xl shadow-slate-900/15 ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800 dark:shadow-black/50"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          disabled={item.disabled}
          onClick={() => {
            if (item.disabled) return
            onClose()
            item.onSelect()
          }}
          className={cn(
            'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50',
            item.danger
              ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/70',
          )}
        >
          {item.icon ? (
            <span className="flex h-4 w-4 shrink-0 items-center justify-center">{item.icon}</span>
          ) : null}
          <span className="truncate">{item.label}</span>
        </button>
      ))}
    </div>,
    document.body,
  )
}
