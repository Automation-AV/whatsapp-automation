import StatusBadge from '@/components/ui/StatusBadge'

interface IntegrationsPanelProps {
  whatsappOperational: boolean
  calendarEnabled: boolean
}

export default function IntegrationsPanel({
  whatsappOperational,
  calendarEnabled,
}: IntegrationsPanelProps) {
  return (
    <section className="rounded-3xl border border-ava-border bg-ava-surface/70 p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
          Conectividad
        </p>

        <h2 className="mt-2 text-lg font-semibold text-ava-text">
          Integraciones
        </h2>

        <p className="mt-2 text-sm text-ava-textSecondary">
          Estado de los servicios conectados al workspace.
        </p>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-ava-border bg-ava-background/50 p-4">
          <div>
            <p className="text-sm font-semibold text-ava-text">
              WhatsApp Business
            </p>

            <p className="mt-1 text-xs text-ava-textMuted">
              Mensajería, contactos y conversaciones
            </p>
          </div>

          <StatusBadge
            status={whatsappOperational ? 'success' : 'warning'}
          >
            {whatsappOperational ? 'Operativo' : 'Pendiente'}
          </StatusBadge>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-ava-border bg-ava-background/50 p-4">
          <div>
            <p className="text-sm font-semibold text-ava-text">
              Google Calendar
            </p>

            <p className="mt-1 text-xs text-ava-textMuted">
              Agenda y programación de citas
            </p>
          </div>

          <StatusBadge
            status={calendarEnabled ? 'success' : 'neutral'}
          >
            {calendarEnabled ? 'Activo' : 'No conectado'}
          </StatusBadge>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-ava-border bg-ava-background/50 p-4">
          <div>
            <p className="text-sm font-semibold text-ava-text">
              Firebase Runtime
            </p>

            <p className="mt-1 text-xs text-ava-textMuted">
              Autenticación, datos y funciones
            </p>
          </div>

          <StatusBadge status="success">
            Operativo
          </StatusBadge>
        </div>
      </div>
    </section>
  )
}
