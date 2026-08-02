import Card from '@/components/ui/Card'

interface MetricCardProps {
  label: string
  value: number
  description: string
  eyebrow?: string
}

export default function MetricCard({
  label,
  value,
  description,
  eyebrow,
}: MetricCardProps) {
  return (
    <Card className="group p-5 transition hover:border-cyan-400/20">
      <div className="flex items-start justify-between gap-4">
        <div>
          {eyebrow && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
              {eyebrow}
            </p>
          )}

          <p className="mt-1 text-sm font-medium text-ava-textSecondary">
            {label}
          </p>
        </div>

        <div className="h-9 w-9 rounded-xl border border-ava-border bg-ava-background/70 p-2">
          <div className="h-full w-full rounded-md bg-gradient-to-br from-cyan-300/70 to-teal-400/20" />
        </div>
      </div>

      <p className="mt-5 text-3xl font-bold tracking-tight text-ava-text">
        {value}
      </p>

      <p className="mt-2 text-sm text-ava-textMuted">
        {description}
      </p>
    </Card>
  )
}
