import EmptyState from './EmptyState'
import MessageBubble from './MessageBubble'
import MessageComposer from './MessageComposer'
import type { ConversationSummary } from './types'

interface ConversationViewProps {
  conversation: ConversationSummary | null
}

export default function ConversationView({
  conversation,
}: ConversationViewProps) {
  if (!conversation) {
    return <EmptyState />
  }

  return (
    <div className="flex h-full min-h-[620px] flex-col">
      <header className="border-b border-ava-border px-5 py-4">
        <p className="font-semibold text-ava-text">
          Contacto {conversation.id}
        </p>
        <p className="mt-1 text-xs text-ava-textMuted">WhatsApp Business</p>
      </header>

      <div className="flex flex-1 flex-col justify-end gap-4 overflow-y-auto bg-ava-background/70 px-5 py-6">
        <MessageBubble
          direction={conversation.lastDirection === 'outbound' ? 'outbound' : 'inbound'}
          text={conversation.lastText || 'Mensaje no textual'}
        />
      </div>

      <MessageComposer disabled />
    </div>
  )
}
