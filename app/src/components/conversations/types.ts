import type { ConversationThread } from '@/types/conversations'

export interface ConversationSummary {
  id: string
  kind: 'internal' | 'whatsapp'
  contactName: string | null
  lastText: string | null
  lastDirection: string | null
  lastUpdated: string | null
  status: ConversationThread['status']
  agentId: string | null
}

export interface HistoryMessage {
  id: string
  kind: 'internal' | 'simulated' | 'whatsapp' | 'unconfirmed'
  direction: 'inbound' | 'outbound'
  text: string | null
  status: string | null
  createdAt: string | null
}

export const conversationStatuses = {
  open: 'Abierta',
  pending: 'Pendiente',
  closed: 'Cerrada',
}
