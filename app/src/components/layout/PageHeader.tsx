import { ReactNode } from 'react'
import { colors } from '@/theme'

interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
}

export default function PageHeader({
  title,
  subtitle,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-ava-border pb-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <div className="mb-3 flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.75)]"
            style={{ backgroundColor: colors.secondary }}
          />

          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ava-textMuted">
            AVA OS
          </span>
        </div>

        <h1 className="text-3xl font-bold text-ava-text">
          {title}
        </h1>

        {subtitle && (
          <p className="mt-2 max-w-3xl text-ava-textSecondary">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-3">
          {actions}
        </div>
      )}
    </div>
  )
}
