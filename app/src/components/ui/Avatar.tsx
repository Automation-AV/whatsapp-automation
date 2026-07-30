interface AvatarProps {
  name?: string | null
  size?: 'sm' | 'md'
}

function getInitials(name?: string | null) {
  const normalized = name?.trim()

  if (!normalized) {
    return 'AV'
  }

  return normalized
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export default function Avatar({
  name,
  size = 'md',
}: AvatarProps) {
  const dimensions =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : 'h-10 w-10 text-sm'

  return (
    <div
      className={[
        'flex shrink-0 items-center justify-center rounded-xl',
        'border border-emerald-400/20',
        'bg-gradient-to-br from-emerald-400/20 to-cyan-400/10',
        'font-semibold text-emerald-200',
        dimensions,
      ].join(' ')}
      aria-label={name || 'Usuario AVA OS'}
    >
      {getInitials(name)}
    </div>
  )
}
