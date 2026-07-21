'use client'

import { useEffect, useState } from 'react'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { useUserProfile } from '@/hooks/useUserProfile'
import { db } from '@/lib/firebaseClient'

interface Conversation { id: string; lastText?: string; lastDirection?: string }

export default function ConversationsPage() {
  const { profile, loading } = useUserProfile()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile?.companyId) return
    getDocs(query(collection(db, 'companies', profile.companyId, 'whatsappThreads'), orderBy('lastUpdated', 'desc'), limit(50)))
      .then((snapshot) => setConversations(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))))
      .catch(() => setError('No se pudieron cargar las conversaciones.'))
  }, [profile])

  if (loading) return <main className="min-h-screen bg-slate-950 p-8 text-slate-100">Cargando conversaciones...</main>
  return (
    <main className="min-h-screen bg-slate-950 p-8 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
          <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">Piloto WhatsApp</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Conversaciones recientes</h1>
        </header>
        {error ? <p className="text-rose-400">{error}</p> : null}
        {conversations.map((conversation) => (
          <article key={conversation.id} className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
            <p className="font-semibold text-white">Contacto {conversation.id}</p>
            <p className="mt-2 text-sm text-slate-400">{conversation.lastDirection === 'outbound' ? 'Saliente' : 'Entrante'}</p>
            <p className="mt-3 text-slate-200">{conversation.lastText || 'Mensaje no textual'}</p>
          </article>
        ))}
        {!error && conversations.length === 0 ? <p className="text-slate-400">No hay conversaciones registradas.</p> : null}
      </div>
    </main>
  )
}
