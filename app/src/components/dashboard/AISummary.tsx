import StatusBadge from '@/components/ui/StatusBadge'

interface AISummaryProps {
  companyName: string
  activeAgents: number
  leads: number
  conversations: number
}

export default function AISummary({
  companyName,
  activeAgents,
  leads,
  conversations,
}: AISummaryProps) {
  return (
    <section className="rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/10 via-ava-surface to-teal-400/5 p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
            AVA Intelligence
          </p>
          <h2 className="mt-3 text-2xl font-semibold text-ava-text">
            Resumen operativo
          </h2>
        </div>
        <StatusBadge status="success">Sistema activo</StatusBadge>
      </div>

      <p className="mt-5 max-w-3xl leading-7 text-ava-textSecondary">
        {companyName} opera con {activeAgents} agentes activos, {leads} leads y{' '}
        {conversations} conversaciones registradas. AVA centraliza estos datos
        para coordinar la actividad comercial y de atención.
      </p>
    </section>
  )
}
