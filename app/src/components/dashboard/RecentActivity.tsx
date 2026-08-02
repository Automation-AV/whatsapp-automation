import EmptyState from '@/components/ui/EmptyState'

interface RecentActivityProps {
  conversations: number
  leads: number
}

export default function RecentActivity({
  conversations,
  leads,
}: RecentActivityProps) {
  const hasActivity = conversations > 0 || leads > 0

  return (
    <section className="rounded-3xl border border-ava-border bg-ava-surface/70 p-6">
      <h2 className="text-lg font-semibold text-ava-text">
        Actividad reciente
      </h2>

      <div className="mt-6">
        {hasActivity ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-ava-border bg-ava-background/50 p-4">
              <p className="text-sm font-semibold text-ava-text">Conversaciones registradas</p>
              <p className="mt-1 text-sm text-ava-textSecondary">{conversations} hilos disponibles en el workspace.</p>
            </div>
            <div className="rounded-2xl border border-ava-border bg-ava-background/50 p-4">
              <p className="text-sm font-semibold text-ava-text">Pipeline comercial</p>
              <p className="mt-1 text-sm text-ava-textSecondary">{leads} leads disponibles en el CRM.</p>
            </div>
          </div>
        ) : (
          <EmptyState
            title="Sin actividad"
            description="Las conversaciones y los leads aparecerán aquí cuando comience la operación."
          />
        )}
      </div>
    </section>
  )
}
