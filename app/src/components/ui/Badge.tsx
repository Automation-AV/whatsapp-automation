import { ReactNode } from 'react'

interface BadgeProps {
  children: ReactNode
  color?: 'green' | 'blue' | 'yellow' | 'red'
}

export default function Badge({
  children,
  color = 'green',
}: BadgeProps) {
  const colors = {
    green:
      'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',

    blue:
      'bg-cyan-500/15 border-cyan-500/30 text-cyan-300',

    yellow:
      'bg-yellow-500/15 border-yellow-500/30 text-yellow-300',

    red:
      'bg-red-500/15 border-red-500/30 text-red-300',
  }

  return (
    <span
      className={[
        'inline-flex items-center',
        'rounded-full',
        'border',
        'px-3 py-1',
        'text-xs font-semibold',
        colors[color],
      ].join(' ')}
    >
      {children}
    </span>
  )
}
