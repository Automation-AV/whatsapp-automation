'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'

interface MessageComposerProps {
  disabled?: boolean
  onSend?: (message: string) => void
}

export default function MessageComposer({
  disabled = false,
  onSend,
}: MessageComposerProps) {
  const [message, setMessage] = useState('')

  function sendMessage() {
    const cleanMessage = message.trim()
    if (!cleanMessage || disabled || !onSend) return
    onSend(cleanMessage)
    setMessage('')
  }

  return (
    <div className="border-t border-ava-border bg-ava-surface/70 p-4">
      <div className="flex items-end gap-3">
        <textarea
          rows={1}
          value={message}
          disabled={disabled}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={disabled ? 'Envío disponible próximamente' : 'Escribe un mensaje'}
          className="min-h-11 flex-1 resize-none rounded-xl border border-ava-border bg-ava-background px-4 py-3 text-sm text-ava-text outline-none transition placeholder:text-ava-textMuted focus:border-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          aria-label="Mensaje"
        />
        <Button
          type="button"
          onClick={sendMessage}
          disabled={disabled || !message.trim() || !onSend}
        >
          Enviar
        </Button>
      </div>
    </div>
  )
}
