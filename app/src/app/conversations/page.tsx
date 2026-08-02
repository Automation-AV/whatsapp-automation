'use client'

import { useEffect, useMemo, useState } from 'react'
import { collection, getDocs, limit, orderBy, query as firestoreQuery } from 'firebase/firestore'
import {
  ChatList,
  ContactPanel,
  ConversationLayout,
  ConversationView,
  type ConversationSummary,
} from '@/components/conversations'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import Badge from '@/components/ui/Badge'
import { useUserProfile } from '@/hooks/useUserProfile'
import { db } from '@/lib/firebaseClient'

export default function ConversationsPage() {
  const { profile, loading } = useUserProfile()
  const companyId = profile?.companyId
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!companyId) return

    setError('')
    getDocs(
      firestoreQuery(
        collection(db, 'companies', companyId, 'whatsappThreads'),
        orderBy('lastUpdated', 'desc'),
        limit(50),
      ),
    )
      .then((snapshot) => {
        const records = snapshot.docs.map((document) => {
          const data = document.data()

          return {
            id: document.id,
            lastText: typeof data.lastText === 'string' ? data.lastText : undefined,
            lastDirection: typeof data.lastDirection === 'string' ? data.lastDirection : undefined,
            lastUpdated: data.lastUpdated,
          }
        })

        setConversations(records)
        setSelectedId((current) => current ?? records[0]?.id ?? null)
      })
      .catch(() => setError('No se pudieron cargar las conversaciones.'))
  }, [companyId])

  const filteredConversations = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    if (!normalizedQuery) return conversations

    return conversations.filter((conversation) =>
      [conversation.id, conversation.lastText]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedQuery)),
    )
  }, [conversations, searchQuery])

  const selectedConversation =
    conversations.find((conversation) => conversation.id === selectedId) ?? null

  if (loading) {
    return <div className="py-16 text-center text-ava-textSecondary">Cargando conversaciones...</div>
  }

  return (
    <PageContainer>
      <PageHeader
        title="Centro de conversaciones"
        subtitle="Consulta la actividad reciente del canal de WhatsApp y el contexto de cada contacto."
        actions={<Badge color="blue">{conversations.length} conversaciones</Badge>}
      />

      {error ? (
        <p className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-5 py-4 text-sm text-rose-200">
          {error}
        </p>
      ) : null}

      <ConversationLayout
        chatList={
          <ChatList
            conversations={filteredConversations}
            selectedId={selectedId}
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onSelect={(conversation) => setSelectedId(conversation.id)}
          />
        }
        conversationView={<ConversationView conversation={selectedConversation} />}
        contactPanel={<ContactPanel conversation={selectedConversation} />}
      />
    </PageContainer>
  )
}
