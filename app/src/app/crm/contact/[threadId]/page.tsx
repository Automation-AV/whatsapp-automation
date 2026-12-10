'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import ConversationContactDetails from '@/components/conversations/ConversationContactDetails'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import Section from '@/components/layout/Section'
import { useAuthState } from '@/hooks/useAuth'
import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '@/lib/firebaseClient'
import type { UserProfile } from '@/lib/profileService'

export default function CrmContactPage() {
  const { threadId } = useParams<{ threadId: string }>()
  const { user, loading } = useAuthState()
  return (
    <PageContainer>
      <PageHeader title="Ficha CRM" actions={<Link className="ava-button ava-button-secondary" href="/conversations">Conversaciones</Link>} />
      <Section title="Datos del contacto">
        {loading && <p role="status">Cargando sesión…</p>}
        {user && <ContactForUser key={user.uid} uid={user.uid} threadId={threadId} />}
      </Section>
    </PageContainer>
  )
}

function ContactForUser({ uid, threadId }: { uid: string; threadId: string }) {
  const [profile, setProfile] = useState<Pick<UserProfile, 'companyId' | 'role'> | null>()
  useEffect(() => onSnapshot(doc(db, 'users', uid), (snapshot) => {
    setProfile(snapshot.exists() ? snapshot.data() as UserProfile : null)
  }, () => setProfile(null)), [uid])

  if (profile === undefined) return <p role="status">Cargando perfil…</p>
  if (!profile?.companyId || !['owner', 'admin', 'manager', 'agent'].includes(profile.role)) {
    return <p role="alert">No tienes acceso a esta ficha.</p>
  }
  return <ConversationContactDetails key={`${profile.companyId}:${profile.role}:${threadId}`} companyId={profile.companyId} threadId={threadId} crm />
}
