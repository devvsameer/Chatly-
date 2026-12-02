import type { Settings } from '../api/types'
import { readableTextColor, timestampColor } from '../lib/color'
import { ReadTicks } from './ReadTicks'

interface ChatPreviewProps {
  settings: Settings
  compact?: boolean
}

export function ChatPreview({ settings, compact = false }: ChatPreviewProps) {
  const textColor = readableTextColor(settings.bubbleColor)
  const timeColor = timestampColor(settings.bubbleColor)
  const background =
    settings.chatBg.kind === 'image' && settings.chatBg.url
      ? {
          backgroundImage: `linear-gradient(rgba(15,23,42,0.06), rgba(15,23,42,0.12)), url("${settings.chatBg.url}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { backgroundColor: settings.chatBg.color }

  return (
    <div
      className="flex flex-col justify-end gap-2 overflow-hidden rounded-2xl border border-slate-200 px-3 py-4 dark:border-slate-700"
      style={{ ...background, minHeight: compact ? 170 : 220 }}
      aria-label="Chat theme preview"
    >
      <div className="flex items-end gap-1.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-700 text-[9px] font-bold text-white">
          MC
        </span>
        <div className="max-w-[72%] rounded-2xl rounded-bl-md bg-white/95 px-3 py-2 text-[12.5px] text-slate-900 shadow-sm ring-1 ring-black/5">
          Hey! Did you try the new theme? ✨
        </div>
      </div>
      <div className="flex justify-end">
        <div
          className="max-w-[72%] rounded-2xl rounded-br-md px-3 py-2 text-[12.5px] shadow-sm ring-1 ring-black/5"
          style={{ backgroundColor: settings.bubbleColor, color: textColor }}
        >
          <p>Looks amazing. Love the wallpaper!</p>
          <div
            className="mt-1 flex items-center justify-end gap-1 text-[9px]"
            style={{ color: timeColor }}
          >
            <span>14:02</span>
            <ReadTicks status="read" color={timeColor} />
          </div>
        </div>
      </div>
      <div className="flex items-end gap-1.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-700 text-[9px] font-bold text-white">
          MC
        </span>
        <div className="max-w-[72%] rounded-2xl rounded-bl-md bg-white/95 px-3 py-2 text-[12.5px] text-slate-900 shadow-sm ring-1 ring-black/5">
          See you at 4! ☕
        </div>
      </div>
    </div>
  )
}
