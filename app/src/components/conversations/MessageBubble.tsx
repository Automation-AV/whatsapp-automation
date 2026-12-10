interface MessageBubbleProps {
  direction: 'inbound' | 'outbound'
  text: string
  timestamp?: string
}

export default function MessageBubble({
  direction,
  text,
  timestamp,
}: MessageBubbleProps) {
  const inbound = direction === 'inbound'

  return (
    <article className={['flex', inbound ? 'justify-start' : 'justify-end'].join(' ')}>
      <div
        className={[
          'min-w-0 max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-lg',
          inbound
            ? 'rounded-bl-md border border-ava-border bg-ava-surface text-ava-text'
            : 'rounded-br-md bg-cyan-400 text-slate-950',
        ].join(' ')}
      >
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>
        {timestamp ? (
          <p className={['mt-1 [overflow-wrap:anywhere] text-right text-[11px]', inbound ? 'text-ava-textMuted' : 'text-slate-900/70'].join(' ')}>
            {timestamp}
          </p>
        ) : null}
      </div>
    </article>
  )
}
