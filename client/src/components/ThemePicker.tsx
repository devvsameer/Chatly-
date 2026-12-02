import type { Settings } from '../api/types'
import { cn } from '../lib/cn'
import { ChatPreview } from './ChatPreview'
import { PaletteIcon } from './icons'

interface ThemePickerProps {
  settings: Settings
  onChangeChatBg: (bg: Settings['chatBg']) => void
  onChangeBubbleColor: (color: string) => void
  onReset: () => void
  disabled?: boolean
}

const BACKGROUNDS = [
  '#efeae2',
  '#f1f5f9',
  '#e0f2fe',
  '#dcfce7',
  '#fef9c3',
  '#fce7f3',
  '#ede9fe',
  '#0b141a',
  '#111827',
  '#1e293b',
  '#064e3b',
  '#3b0764',
]

const BUBBLES = [
  '#059669',
  '#10b981',
  '#0d9488',
  '#0284c7',
  '#4f46e5',
  '#7c3aed',
  '#db2777',
  '#e11d48',
  '#ea580c',
  '#ca8a04',
  '#475569',
  '#111827',
]

export function ThemePicker({
  settings,
  onChangeChatBg,
  onChangeBubbleColor,
  onReset,
  disabled = false,
}: ThemePickerProps) {
  const selectedBackground =
    settings.chatBg.kind === 'solid' ? settings.chatBg.color.toLowerCase() : ''

  return (
    <div className="space-y-4">
      <ChatPreview settings={settings} compact />

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Chat background</p>
          <p className="text-[10px] font-medium text-slate-400">
            {settings.chatBg.kind === 'image' ? 'Photo' : 'Solid color'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Chat background color">
          {BACKGROUNDS.map((color) => (
            <button
              key={color}
              type="button"
              disabled={disabled}
              onClick={() => onChangeChatBg({ kind: 'solid', color, url: null })}
              aria-label={`Background color ${color}`}
              aria-pressed={selectedBackground === color.toLowerCase() && settings.chatBg.kind === 'solid'}
              className={cn(
                'h-8 w-8 rounded-full border border-black/10 shadow-sm transition hover:scale-105 disabled:opacity-50 dark:border-white/20',
                selectedBackground === color.toLowerCase() &&
                  settings.chatBg.kind === 'solid' &&
                  'ring-2 ring-brand-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
              )}
              style={{ backgroundColor: color }}
            />
          ))}
          <label
            className={cn(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 px-2.5 text-[10px] font-semibold text-slate-600 transition hover:border-brand-400 dark:border-slate-600 dark:text-slate-300',
              disabled && 'pointer-events-none opacity-50',
            )}
            title="Custom background color"
          >
            <PaletteIcon className="h-3.5 w-3.5" />
            Custom
            <input
              type="color"
              className="h-0 w-0 opacity-0"
              value={selectedBackground || settings.chatBg.color}
              disabled={disabled}
              onChange={(event) =>
                onChangeChatBg({ kind: 'solid', color: event.target.value, url: null })
              }
              aria-label="Custom chat background color"
            />
          </label>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">Your bubble color</p>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bubble color">
          {BUBBLES.map((color) => (
            <button
              key={color}
              type="button"
              disabled={disabled}
              onClick={() => onChangeBubbleColor(color)}
              aria-label={`Bubble color ${color}`}
              aria-pressed={settings.bubbleColor.toLowerCase() === color.toLowerCase()}
              className={cn(
                'h-8 w-8 rounded-full border border-black/10 shadow-sm transition hover:scale-105 disabled:opacity-50 dark:border-white/20',
                settings.bubbleColor.toLowerCase() === color.toLowerCase() &&
                  'ring-2 ring-brand-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
              )}
              style={{ backgroundColor: color }}
            />
          ))}
          <label
            className={cn(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 px-2.5 text-[10px] font-semibold text-slate-600 transition hover:border-brand-400 dark:border-slate-600 dark:text-slate-300',
              disabled && 'pointer-events-none opacity-50',
            )}
            title="Custom bubble color"
          >
            <PaletteIcon className="h-3.5 w-3.5" />
            Custom
            <input
              type="color"
              className="h-0 w-0 opacity-0"
              value={settings.bubbleColor}
              disabled={disabled}
              onChange={(event) => onChangeBubbleColor(event.target.value)}
              aria-label="Custom bubble color"
            />
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onReset}
          disabled={disabled}
          className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-rose-600 hover:underline disabled:opacity-50 dark:text-slate-400"
        >
          Reset chat theme
        </button>
      </div>
    </div>
  )
}
