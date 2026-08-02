import Badge from '@/components/ui/Badge'
import type { ConversationSummary } from './types'

interface ContactPanelProps {
  conversation: ConversationSummary | null
}

export default function ContactPanel({ conversation }: ContactPanelProps) {
  return (
    <aside className="h-full bg-ava-surface/40 p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ava-textMuted">
        Contacto
      </p>

      {conversation ? (
        <div className="mt-6 space-y-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-lg font-semibold text-cyan-100">
            {conversation.id.slice(0, 2).toUpperCase()}
          </div>

          <div>
            <p className="break-all text-lg font-semibold text-ava-text">
              Contacto {conversation.id}
            </p>
            <p className="mt-1 text-sm text-ava-textSecondary">
              Canal WhatsApp
            </p>
          </div>

          <Badge color="blue">Conversación activa</Badge>

          <dl className="divide-y divide-ava-border text-sm">
            <div className="py-3">
              <dt className="text-ava-textMuted">Última dirección</dt>
              <dd className="mt-1 font-medium text-ava-text">
                {conversation.lastDirection === 'outbound'
                  ? 'Saliente'
                  : 'Entrante'}
              </dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="mt-6 text-sm leading-6 text-ava-textMuted">
          Selecciona una conversación para consultar su contexto.
        </p>
      )}
    </aside>
  )
}
