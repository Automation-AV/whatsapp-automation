import type { ReactNode } from 'react'
import EmptyState from './EmptyState'
import MessageBubble from './MessageBubble'
import MessageComposer from './MessageComposer'
import type { ConversationSummary, HistoryMessage } from './types'

const labels = {
  internal: 'Interno',
  simulated: 'Simulado',
  whatsapp: 'WhatsApp',
  unconfirmed: 'Sin confirmación del proveedor',
}

const providerStatuses: Record<string, string> = {
  received: 'Recibido',
  accepted: 'Aceptado por el proveedor',
  sent: 'Enviado',
  delivered: 'Entregado',
  read: 'Leído',
  failed: 'Fallido',
}

export default function ConversationView({
  conversation,
  messages,
  controls,
  empty,
}: {
  conversation: ConversationSummary | null
  messages: HistoryMessage[]
  controls?: ReactNode
  empty?: boolean
}) {
  if (!conversation) return <EmptyState />

  return (
    <div className="flex h-full min-h-[620px] flex-col">
      <header className="border-b border-ava-border px-5 py-4">
        <p className="font-semibold text-ava-text">{conversation.contactName || conversation.id}</p>
        <p className="mt-1 text-xs text-ava-textMuted">
          {conversation.kind === 'internal' ? 'Prueba interna' : 'WhatsApp Business'}
        </p>
      </header>

      <div className="flex max-h-[620px] flex-1 flex-col gap-4 overflow-y-auto bg-ava-background/70 px-5 py-6">
        {controls}
        {empty && <p className="text-sm text-ava-textMuted">Todavía no hay mensajes en esta conversación.</p>}
        {[...messages].reverse().map((message) => {
          const status = message.kind === 'whatsapp' && message.status
            ? providerStatuses[message.status]
            : null
          return (
            <MessageBubble
              key={message.id}
              direction={message.direction}
              text={message.text || 'Mensaje no textual'}
              timestamp={[
                labels[message.kind],
                status,
                message.createdAt && new Date(message.createdAt).toLocaleString('es'),
              ].filter(Boolean).join(' · ')}
            />
          )
        })}
      </div>

      <MessageComposer disabled />
    </div>
  )
}
