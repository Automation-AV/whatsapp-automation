import type { ConversationSummary } from './types'

interface ChatItemProps {
  conversation: ConversationSummary
  selected: boolean
  onSelect: () => void
}

export default function ChatItem({
  conversation,
  selected,
  onSelect,
}: ChatItemProps) {
  const name = conversation.contactName || conversation.id

  return (
    <button
      type="button"
      onClick={onSelect}
      className={[
        'w-full border-b border-ava-border px-4 py-4 text-left transition',
        selected
          ? 'bg-cyan-400/10'
          : 'hover:bg-ava-surface/70',
      ].join(' ')}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-400/20 bg-cyan-400/10 text-sm font-semibold text-cyan-200">
          {name.slice(0, 2).toUpperCase()}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ava-text">
            {name}
          </span>
          <span className="mt-1 block truncate text-xs text-ava-textMuted">
            {conversation.kind === 'internal' ? 'Prueba interna' : 'WhatsApp'}
            {conversation.lastText && ` · ${conversation.lastText}`}
          </span>
        </span>

        <span className="h-2 w-2 rounded-full bg-cyan-300" aria-hidden="true" />
      </div>
    </button>
  )
}
