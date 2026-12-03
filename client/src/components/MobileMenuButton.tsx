import { cn } from '../lib/cn'
import { useUiStore } from '../store/uiStore'
import { MenuIcon } from './icons'

interface MobileMenuButtonProps {
  className?: string
}

/** Opens the mobile sidebar drawer. Hidden on desktop where the sidebar is always visible. */
export function MobileMenuButton({ className }: MobileMenuButtonProps) {
  const openSidebar = useUiStore((state) => state.openSidebar)

  return (
    <button
      type="button"
      onClick={openSidebar}
      aria-label="Open chats menu"
      title="Chats"
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 md:hidden',
        className,
      )}
    >
      <MenuIcon className="h-5 w-5" />
    </button>
  )
}
