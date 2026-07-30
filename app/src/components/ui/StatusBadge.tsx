interface StatusBadgeProps {
  children: React.ReactNode
  status?: 'success' | 'warning' | 'neutral' | 'danger'
  showDot?: boolean
}

const styles = {
  success:
    'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  warning:
    'border-amber-400/20 bg-amber-400/10 text-amber-200',
  neutral:
    'border-slate-700 bg-slate-800/70 text-slate-300',
  danger:
    'border-rose-400/20 bg-rose-400/10 text-rose-200',
}

const dots = {
  success: 'bg-emerald-400',
  warning: 'bg-amber-300',
  neutral: 'bg-slate-400',
  danger: 'bg-rose-400',
}

export default function StatusBadge({
  children,
  status = 'neutral',
  showDot = true,
}: StatusBadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-2 rounded-full border',
        'px-3 py-1.5 text-xs font-medium',
        styles[status],
      ].join(' ')}
    >
      {showDot && (
        <span
          className={[
            'h-1.5 w-1.5 rounded-full',
            dots[status],
          ].join(' ')}
        />
      )}

      {children}
    </span>
  )
}
