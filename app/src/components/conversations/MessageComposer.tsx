'use client'

import { useRef, useState, type FormEvent } from 'react'
import Button from '@/components/ui/Button'

export default function MessageComposer({ onSend, disabledReason }: {
  onSend?: (message: string, requestId: string) => Promise<void>
  disabledReason?: string
}) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<'success' | 'error' | null>(null)
  const attempt = useRef<{ text: string; id: string } | null>(null)
  const pending = useRef(false)
  const disabled = !onSend || Boolean(disabledReason)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = message.trim()
    if (!text || disabled || pending.current || !onSend) return

    pending.current = true
    setBusy(true)
    setFeedback(null)
    try {
      if (attempt.current?.text !== text) attempt.current = { text, id: crypto.randomUUID() }
      await onSend(text, attempt.current.id)
      attempt.current = null
      setMessage('')
      setFeedback('success')
    } catch {
      setFeedback('error')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} aria-busy={busy} className="shrink-0 border-t border-ava-border bg-ava-surface px-3 py-3 sm:px-4">
      <p className="mb-2 text-xs text-ava-textSecondary">{disabledReason || 'Mensaje interno de prueba'}</p>
      <div className="flex items-end gap-2">
        <textarea
          rows={2}
          maxLength={2000}
          value={message}
          disabled={disabled || busy}
          onChange={(event) => { setMessage(event.target.value); setFeedback(null) }}
          placeholder={disabled ? 'Envío no disponible' : 'Escribe un mensaje…'}
          className="min-w-0 flex-1 resize-none rounded-xl border border-ava-border bg-ava-background px-3 py-2 text-base text-ava-text outline-none focus:border-cyan-400 disabled:opacity-60 sm:text-sm"
          aria-label="Mensaje"
        />
        <Button type="submit" className="shrink-0" disabled={disabled || busy || !message.trim()}>
          {busy ? 'Guardando…' : 'Enviar'}
        </Button>
      </div>
      {feedback === 'success' && <p role="status" className="mt-2 text-xs text-emerald-300">Mensaje interno registrado.</p>}
      {feedback === 'error' && <p role="alert" className="mt-2 text-xs text-rose-300">No se pudo confirmar el registro. Puedes reintentar.</p>}
    </form>
  )
}
