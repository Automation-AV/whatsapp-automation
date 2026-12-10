'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { postJson } from '@/lib/apiClient'

type ContactResult = {
  contact: { kind: 'clients' | 'leads'; name: string | null; phone: string | null; email: string | null } | null
  phone: string | null
}

export default function ConversationContactDetails({ threadId, companyId, crm = false }: {
  threadId: string
  companyId: string
  crm?: boolean
}) {
  const [result, setResult] = useState<ContactResult | null>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const request = new AbortController()
    postJson('manageConversations', { action: 'contact', threadId, companyId }, { signal: request.signal })
      .then((response) => { if (!request.signal.aborted) setResult(response) })
      .catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [companyId, threadId])

  if (failed) return <p role="alert" className="text-sm text-rose-300">No se pudieron cargar los datos de contacto.</p>
  if (!result) return <p role="status" className="text-sm text-ava-textMuted">Cargando datos de contacto…</p>
  if (!result.contact) return <div className="space-y-2 text-sm text-ava-textSecondary">
    {!crm && result.phone && <p>Teléfono · {result.phone}</p>}
    <p>Sin ficha CRM vinculada.</p>
  </div>

  const { contact } = result
  return (
    <div className="min-w-0 space-y-3 text-sm [overflow-wrap:anywhere]">
      <dl className="space-y-2">
        <div><dt className="text-ava-textMuted">Nombre en CRM</dt><dd>{contact.name || '—'}</dd></div>
        <div><dt className="text-ava-textMuted">Teléfono</dt><dd>{contact.phone || '—'}</dd></div>
        <div><dt className="text-ava-textMuted">Correo electrónico</dt><dd>{contact.email || '—'}</dd></div>
      </dl>
      {!crm && <Link className="inline-block text-cyan-200 underline underline-offset-4"
        href={`/crm/contact/${encodeURIComponent(threadId)}`}>
        Abrir ficha CRM
      </Link>}
    </div>
  )
}
