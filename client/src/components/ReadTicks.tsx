import type { MessageStatus } from '../api/types'

interface ReadTicksProps {
  status: MessageStatus
  color?: string
  className?: string
}

/** Single grey tick = sent, double tick = delivered, blue double tick = read. */
export function ReadTicks({ status, color = 'rgba(255,255,255,0.8)', className }: ReadTicksProps) {
  const isRead = status === 'read'
  const stroke = isRead ? '#38bdf8' : color
  const isDouble = status === 'delivered' || status === 'read'

  return (
    <svg
      viewBox={isDouble ? '0 0 20 12' : '0 0 12 12'}
      className={className ?? (isDouble ? 'h-3.5 w-4' : 'h-3.5 w-3')}
      aria-label={isRead ? 'Read' : status === 'delivered' ? 'Delivered' : 'Sent'}
      role="img"
    >
      <path
        d="M1.5 6.5 4.5 9.5 10.5 1.5"
        fill="none"
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {isDouble ? (
        <path
          d="M8 6.5 11 9.5 17 1.5"
          fill="none"
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  )
}
