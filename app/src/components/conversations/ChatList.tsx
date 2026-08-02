import SearchInput from '@/components/ui/SearchInput'
import ChatItem from './ChatItem'
import type { ConversationSummary } from './types'

interface ChatListProps {
  conversations: ConversationSummary[]
  selectedId: string | null
  query: string
  onQueryChange: (value: string) => void
  onSelect: (conversation: ConversationSummary) => void
}

export default function ChatList({
  conversations,
  selectedId,
  query,
  onQueryChange,
  onSelect,
}: ChatListProps) {
  return (
    <div className="flex h-full min-h-[420px] flex-col bg-ava-surface/50">
      <div className="border-b border-ava-border p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-ava-textMuted">
          Bandeja de entrada
        </p>
        <SearchInput
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Buscar conversación"
          aria-label="Buscar conversación"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations.map((conversation) => (
          <ChatItem
            key={conversation.id}
            conversation={conversation}
            selected={conversation.id === selectedId}
            onSelect={() => onSelect(conversation)}
          />
        ))}

        {conversations.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ava-textMuted">
            No hay conversaciones que coincidan.
          </p>
        ) : null}
      </div>
    </div>
  )
}
