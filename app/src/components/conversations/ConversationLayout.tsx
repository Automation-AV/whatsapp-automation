import type { ReactNode } from 'react'

export type ConversationPanel = 'inbox' | 'history' | 'contact'

const panels = {
  inbox: 'Bandeja',
  history: 'Conversación',
  contact: 'Contacto',
} as const

export default function ConversationLayout({
  chatList,
  conversationView,
  contactPanel,
  activePanel,
  hasConversation,
  onPanelChange,
}: {
  chatList: ReactNode
  conversationView: ReactNode
  contactPanel: ReactNode
  activePanel: ConversationPanel
  hasConversation: boolean
  onPanelChange: (panel: ConversationPanel) => void
}) {
  return (
    <div className="ava-conversations">
      <nav className="ava-conversation-navigation flex flex-wrap gap-1 border-b border-ava-border bg-ava-surface px-2 py-2" aria-label="Paneles de conversaciones">
        {(Object.keys(panels) as ConversationPanel[]).map((panel) => (
          <button key={panel} type="button" aria-controls={`conversation-${panel}`}
            aria-pressed={activePanel === panel} disabled={panel !== 'inbox' && !hasConversation}
            onClick={() => onPanelChange(panel)}
            className="rounded-lg px-3 py-2 text-sm text-ava-textSecondary aria-pressed:bg-cyan-400/10 aria-pressed:text-ava-text disabled:opacity-40">
            {panels[panel]}
          </button>
        ))}
      </nav>
      <div className="ava-conversation-grid" data-panel={activePanel}>
        <section id="conversation-inbox" aria-label="Bandeja de entrada">{chatList}</section>
        <section id="conversation-history" aria-label="Historial y compositor">{conversationView}</section>
        <section id="conversation-contact" aria-label="Información del contacto">{contactPanel}</section>
      </div>
    </div>
  )
}
