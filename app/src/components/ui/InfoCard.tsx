import { ReactNode } from 'react'

interface InfoCardProps {
  title: string
  value: ReactNode
  subtitle?: string
}

export default function InfoCard({
  title,
  value,
  subtitle,
}: InfoCardProps) {
  return (
    <div className="rounded-3xl border border-ava-border bg-ava-surface/70 p-6">

      <p className="text-xs font-semibold uppercase tracking-wider text-ava-textMuted">
        {title}
      </p>

      <h2 className="mt-3 text-2xl font-bold text-ava-text">
        {value}
      </h2>

      {subtitle && (
        <p className="mt-2 text-sm text-ava-textSecondary">
          {subtitle}
        </p>
      )}

    </div>
  )
}
