import { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  description: string
  icon?: ReactNode
}

export default function EmptyState({
  title,
  description,
  icon,
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-ava-border bg-ava-surface/40 px-8 py-12 text-center">

      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-400/10">
        {icon || (
          <span className="text-3xl">📭</span>
        )}
      </div>

      <h3 className="text-xl font-semibold text-ava-text">
        {title}
      </h3>

      <p className="mx-auto mt-3 max-w-md text-ava-textSecondary">
        {description}
      </p>

    </div>
  )
}
