import Badge from '@/components/ui/Badge'
import type { ReactNode } from 'react'
import { conversationStatuses, type ConversationSummary } from './types'

interface ContactPanelProps {
  conversation: ConversationSummary | null
  children?: ReactNode
}

export default function ContactPanel({ conversation, children }: ContactPanelProps) {
  const name = conversation?.contactName || conversation?.id
  return (
    <aside className="h-full overflow-y-auto overscroll-contain bg-ava-surface/40 p-4 [overflow-wrap:anywhere]">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ava-textMuted">
        Contacto
      </p>

      {conversation ? (
        <div className="mt-6 space-y-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-lg font-semibold text-cyan-100">
            {name?.slice(0, 2).toUpperCase()}
          </div>

          <div>
            <p className="text-lg font-semibold text-ava-text">
              {name}
            </p>
            <p className="mt-1 text-sm text-ava-textSecondary">
              {conversation.kind === 'internal' ? 'Prueba interna' : 'Canal WhatsApp'}
            </p>
          </div>

          <Badge color="blue">{conversationStatuses[conversation.status]}</Badge>

          {children}
          <dl className="divide-y divide-ava-border text-sm">
            <div className="py-3">
              <dt className="text-ava-textMuted">Última dirección</dt>
              <dd className="mt-1 font-medium text-ava-text">
                {conversation.lastDirection === 'outbound'
                  ? 'Saliente'
                  : conversation.lastDirection === 'inbound' ? 'Entrante' : 'Sin mensajes'}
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
