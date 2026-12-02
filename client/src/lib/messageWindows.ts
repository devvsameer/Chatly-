import type { Message } from '../api/types'

/** Must match the server's windows in `server/src/lib/messageWindows.ts`. */
export const MESSAGE_EDIT_WINDOW_MS = 5 * 60 * 1000
export const MESSAGE_DELETE_WINDOW_MS = 24 * 60 * 60 * 1000

function ageMs(message: Message): number {
  return Date.now() - new Date(message.createdAt).getTime()
}

export function canEditMessage(message: Message): boolean {
  return (
    !message.deletedAt &&
    message.type === 'text' &&
    !message.tempId &&
    ageMs(message) <= MESSAGE_EDIT_WINDOW_MS
  )
}

export function canDeleteMessage(message: Message): boolean {
  return !message.deletedAt && !message.tempId && ageMs(message) <= MESSAGE_DELETE_WINDOW_MS
}

/** "4 min left" / "23 h left" for the action sheet. */
export function remainingLabel(windowMs: number, message: Message): string {
  const left = Math.max(0, windowMs - ageMs(message))
  const minutes = Math.max(1, Math.ceil(left / 60_000))
  if (minutes >= 120) return `${Math.ceil(minutes / 60)} h left`
  return `${minutes} min left`
}
