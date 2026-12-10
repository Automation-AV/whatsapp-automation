'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import Button from '@/components/ui/Button'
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
  onSend,
  disabledReason,
  visible,
  onRefresh,
  refreshing,
}: {
  conversation: ConversationSummary | null
  messages: HistoryMessage[]
  controls?: ReactNode
  empty?: boolean
  onSend?: (text: string, requestId: string) => Promise<void>
  disabledReason?: string
  visible?: boolean
  onRefresh?: () => void
  refreshing?: boolean
}) {
  const history = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const previous = useRef<{ newest?: string; oldest?: string; height: number } | null>(null)
  const newest = messages[0]?.id
  const oldest = messages.at(-1)?.id
  useLayoutEffect(() => {
    const viewport = history.current
    if (!viewport?.clientHeight) return
    const before = previous.current
    if (!before || newest !== before.newest) {
      pinned.current = true
      viewport.scrollTop = viewport.scrollHeight
    } else if (oldest !== before.oldest) {
      viewport.scrollTop += viewport.scrollHeight - before.height
    }
    previous.current = { newest, oldest, height: viewport.scrollHeight }
  }, [newest, oldest, visible])
  useEffect(() => {
    const viewport = history.current
    if (!viewport) return
    const resize = new ResizeObserver(() => {
      if (pinned.current && viewport.clientHeight) viewport.scrollTop = viewport.scrollHeight
      if (previous.current && viewport.clientHeight) previous.current.height = viewport.scrollHeight
    })
    resize.observe(viewport)
    return () => resize.disconnect()
  }, [])
  if (!conversation) return <EmptyState />

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <header className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-ava-border px-3 py-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-ava-text" title={conversation.contactName || conversation.id}>{conversation.contactName || conversation.id}</p>
          <p className="mt-1 text-xs text-ava-textMuted">
            {conversation.kind === 'internal' ? 'Prueba interna' : 'WhatsApp Business'}
          </p>
        </div>
        {onRefresh && <Button type="button" variant="ghost" disabled={refreshing} onClick={onRefresh}
          aria-label="Actualizar historial">Actualizar</Button>}
      </header>

      <div ref={history} data-message-scroll onScroll={({ currentTarget: viewport }) => {
        if (viewport.clientHeight) pinned.current = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop < 16
      }} className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain bg-ava-background/70 px-4 py-4 [overflow-anchor:none]">
        {controls}
        {empty && <p className="text-sm text-ava-textMuted">Todavía no hay mensajes en esta conversación.</p>}
        {[...messages].reverse().map((message) => {
          const status = message.kind === 'whatsapp' && message.status
            ? providerStatuses[message.status]
            : message.kind === 'internal' && message.status === 'recorded' ? 'Registrado' : null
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

      <MessageComposer onSend={onSend} disabledReason={disabledReason} />
    </div>
  )
}
