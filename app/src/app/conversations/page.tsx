'use client'

import { useEffect, useRef, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { ChatList, ContactPanel, ConversationLayout, ConversationView, type ConversationSummary } from '@/components/conversations'
import ConversationContactDetails from '@/components/conversations/ConversationContactDetails'
import type { ConversationPanel } from '@/components/conversations/ConversationLayout'
import { useAppShellRuntime } from '@/components/shell/AppShellContext'
import { conversationStatuses, type HistoryMessage } from '@/components/conversations/types'
import PageContainer from '@/components/layout/PageContainer'
import Button from '@/components/ui/Button'
import { useAuthState } from '@/hooks/useAuth'
import { postJson } from '@/lib/apiClient'
import { db } from '@/lib/firebaseClient'
import type { UserProfile } from '@/lib/profileService'

type Option = { id: string; name: string | null }
type Page<T> = { items: T[]; nextCursor: string | null }
type ContactKind = 'clients' | 'leads'
const selectClass = 'w-full rounded-xl border border-ava-border bg-ava-background px-3 py-2 text-sm text-ava-text'

function usePage<T extends { id: string }>(companyId: string, action: string, parameter = '') {
  const [result, setResult] = useState<Page<T>>({ items: [], nextCursor: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [request, setRequest] = useState<{ cursor?: string }>({})
  const controller = useRef<AbortController | null>(null)

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    const cursor = request.cursor
    const filter = action === 'history' ? { threadId: parameter }
      : action === 'contacts' ? { kind: parameter } : {}
    postJson('manageConversations', { companyId, action, cursor, ...filter }, { signal: abort.signal })
      .then((page: Page<T>) => {
        if (abort.signal.aborted) return
        setResult((previous) => ({
          items: cursor
            ? [...new Map([...previous.items, ...page.items].map((item) => [item.id, item])).values()]
            : page.items,
          nextCursor: page.nextCursor,
        }))
      })
      .catch(() => { if (!abort.signal.aborted) setError(true) })
      .finally(() => { if (!abort.signal.aborted) setLoading(false) })
    return () => abort.abort()
  }, [companyId, action, parameter, request])

  function load(cursor?: string) {
    controller.current?.abort()
    setLoading(true)
    setError(false)
    setRequest({ cursor })
  }

  return { ...result, loading, error, load }
}

function PageControls({ page, label }: {
  page: { loading: boolean; error: boolean; nextCursor: string | null; load: (cursor?: string) => void }
  label: string
}) {
  return (
    <div className="space-y-2 text-sm">
      {page.loading && <p role="status">Cargando {label}…</p>}
      {page.error && <>
        <p role="alert" className="text-rose-300">No se pudo cargar {label}.</p>
        <Button type="button" variant="secondary" onClick={() => page.load()}>Reintentar</Button>
      </>}
      {page.nextCursor && !page.loading && !page.error &&
        <Button type="button" variant="secondary" onClick={() => page.load(page.nextCursor!)}>Cargar más</Button>}
    </div>
  )
}

export default function ConversationsPage() {
  const { user, loading } = useAuthState()
  if (loading) return <p role="status">Cargando sesión…</p>
  if (!user) return <p>Inicia sesión para consultar las conversaciones.</p>
  return <CompanyConversations key={user.uid} uid={user.uid} />
}

function CompanyConversations({ uid }: { uid: string }) {
  const [profile, setProfile] = useState<Pick<UserProfile, 'companyId' | 'role'> | null>()
  const [error, setError] = useState(false)
  useEffect(() => onSnapshot(doc(db, 'users', uid), (snapshot) => {
    setProfile(snapshot.exists() ? snapshot.data() as UserProfile : null)
  }, () => {
    setProfile(null)
    setError(true)
  }), [uid])

  if (error) return <p role="alert">No se pudo consultar el perfil.</p>
  if (profile === undefined) return <p role="status">Cargando perfil…</p>
  if (!profile?.companyId || !['owner', 'admin', 'manager', 'agent'].includes(profile.role)) {
    return <p>No tienes acceso al centro de conversaciones.</p>
  }
  return <Workspace key={`${profile.companyId}:${profile.role}`} companyId={profile.companyId} canAssign={profile.role !== 'agent'} />
}

function Workspace({ companyId, canAssign }: { companyId: string; canAssign: boolean }) {
  const list = usePage<ConversationSummary>(companyId, 'list')
  const [activePanel, setActivePanel] = useState<ConversationPanel>('inbox')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createdThread, setCreatedThread] = useState<ConversationSummary | null>(null)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState('')
  const [fault, setFault] = useState('')
  const [busy, setBusy] = useState(false)
  const [updates, setUpdates] = useState<Record<string, Partial<ConversationSummary>>>({})
  const mutation = useRef<AbortController | null>(null)
  useEffect(() => () => mutation.current?.abort(), [])

  const rows = createdThread && !list.items.some((row) => row.id === createdThread.id)
    ? [createdThread, ...list.items]
    : list.items
  const conversations = rows.map((row) => ({ ...row, ...updates[row.id] }))
  const selected = conversations.find((row) => row.id === selectedId) ?? null
  const filter = query.trim().toLowerCase()
  const visible = conversations.filter((row) => [row.id, row.contactName, row.lastText]
    .some((value) => value?.toLowerCase().includes(filter)))

  async function mutate(payload: Record<string, unknown>, apply: (result: { id: string; created?: boolean; conversation?: ConversationSummary }) => string) {
    if (mutation.current) return
    const abort = new AbortController()
    mutation.current = abort
    setBusy(true)
    setNotice('')
    setFault('')
    try {
      const result = await postJson('manageConversations', { ...payload, companyId }, { signal: abort.signal })
      if (!abort.signal.aborted) setNotice(apply(result))
    } catch {
      if (!abort.signal.aborted) setFault('No se pudo guardar el cambio. Comprueba el acceso y vuelve a intentarlo.')
    } finally {
      if (!abort.signal.aborted) {
        mutation.current = null
        setBusy(false)
      }
    }
  }

  return (
    <PageContainer className="flex h-[calc(100dvh-8rem)] min-h-[36rem] min-w-0 flex-col gap-4 !space-y-0 lg:h-[calc(100dvh-10rem)]">
      <div className="shrink-0 space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ava-border pb-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-ava-text sm:text-2xl">Centro de conversaciones</h1>
            <p className="mt-1 text-sm text-ava-textSecondary">WhatsApp y pruebas internas</p>
          </div>
          <Button type="button" disabled={busy} onClick={() => setCreating(!creating)}>
            {creating ? 'Cancelar' : 'Nueva conversación'}
          </Button>
        </header>
        {notice && <p role="status" className="text-emerald-300">{notice}</p>}
        {fault && <p role="alert" className="text-rose-300">{fault}</p>}
        {creating && <CreateConversation companyId={companyId} busy={busy} onCreate={(kind, contactId) =>
          mutate({ action: 'create', kind, contactId }, (result) => {
            setCreating(false)
            setCreatedThread(result.conversation ?? null)
            setSelectedId(result.id)
            setActivePanel('history')
            setQuery('')
            list.load()
            return result.created ? 'Conversación interna creada.' : 'Ya existe una conversación interna para este contacto.'
          })} />}
      </div>
      <ConversationLayout
        activePanel={selected ? activePanel : 'inbox'}
        hasConversation={Boolean(selected)}
        onPanelChange={setActivePanel}
        chatList={<ChatList conversations={visible} selectedId={selectedId} query={query} loading={list.loading}
          onQueryChange={setQuery} onSelect={(conversation) => { setSelectedId(conversation.id); setActivePanel('history') }}
          footer={<>
            <PageControls page={list} label="las conversaciones" />
            <Button type="button" variant="ghost" disabled={list.loading} onClick={() => { setUpdates({}); list.load() }}>Actualizar bandeja</Button>
          </>}
        />}
        conversationView={selected
          ? <History key={selected.id} companyId={companyId} conversation={selected}
              visible={activePanel === 'history'} onRecorded={() => list.load()} />
          : <ConversationView conversation={null} messages={[]} />}
        contactPanel={<ContactPanel conversation={selected}>
          {selected && <>
            <ConversationContactDetails key={selected.id} companyId={companyId} threadId={selected.id} />
            <label className="block space-y-1">
              <span>Estado</span>
              <select className={selectClass} value={selected.status} disabled={busy} onChange={(event) => {
                const status = event.target.value as ConversationSummary['status']
                void mutate({ action: 'setStatus', threadId: selected.id, status }, () => {
                  setUpdates((previous) => ({ ...previous, [selected.id]: { ...previous[selected.id], status } }))
                  return 'Estado actualizado.'
                })
              }}>
                {Object.entries(conversationStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            {canAssign ? <AgentPicker key={selected.id} companyId={companyId} current={selected.agentId}
              busy={busy} onAssign={(agentId) =>
                mutate({ action: 'assign', threadId: selected.id, agentId }, () => {
                  setUpdates((previous) => ({ ...previous, [selected.id]: { ...previous[selected.id], agentId } }))
                  return 'Agente asignado.'
                })} />
              : <p className="text-sm">Agente asignado · {selected.agentId || 'Sin asignar'}</p>}
          </>}
        </ContactPanel>}
      />
    </PageContainer>
  )
}

function History({ companyId, conversation, visible, onRecorded }: {
  companyId: string
  conversation: ConversationSummary
  visible: boolean
  onRecorded: () => void
}) {
  const page = usePage<HistoryMessage>(companyId, 'history', conversation.id)
  const { runtime } = useAppShellRuntime()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const isInternal = conversation.kind === 'internal'
  const integration = runtime?.company.id === companyId ? runtime.integrations.whatsapp : null
  const connected = integration?.enabled && integration.configured && integration.connectionStatus === 'connected'
  const disabledReason = isInternal ? undefined : !integration
    ? 'No se pudo confirmar la conexión de WhatsApp. Envíos deshabilitados.'
    : connected ? 'WhatsApp conectado. Envíos deshabilitados.' : 'WhatsApp no conectado. Envíos deshabilitados.'

  async function record(text: string, requestId: string) {
    const request = new AbortController()
    pending.current = request
    try {
      await postJson('manageConversations', {
        companyId, action: 'addInternalMessage', threadId: conversation.id, text, requestId,
      }, { signal: request.signal })
      if (!request.signal.aborted) {
        page.load()
        onRecorded()
      }
    } finally {
      if (pending.current === request) pending.current = null
    }
  }

  return <ConversationView conversation={conversation} messages={page.items}
    visible={visible} onSend={isInternal ? record : undefined} disabledReason={disabledReason}
    empty={!page.loading && !page.error && !page.items.length}
    controls={<PageControls page={page} label="el historial" />}
    onRefresh={() => page.load()} refreshing={page.loading} />
}

function CreateConversation({ companyId, busy, onCreate }: {
  companyId: string
  busy: boolean
  onCreate: (kind: ContactKind, id: string) => void
}) {
  const [kind, setKind] = useState<ContactKind>('clients')
  return (
    <div className="space-y-3 rounded-2xl border border-ava-border bg-ava-surface p-5">
      <label className="block space-y-1">
        <span>Tipo de contacto</span>
        <select className={selectClass} value={kind} disabled={busy} onChange={(event) => setKind(event.target.value as ContactKind)}>
          <option value="clients">Clientes</option>
          <option value="leads">Contactos del CRM</option>
        </select>
      </label>
      <ContactPicker key={kind} companyId={companyId} kind={kind} busy={busy} onCreate={(id) => onCreate(kind, id)} />
    </div>
  )
}

function ContactPicker({ companyId, kind, busy, onCreate }: {
  companyId: string
  kind: ContactKind
  busy: boolean
  onCreate: (id: string) => void
}) {
  const page = usePage<Option>(companyId, 'contacts', kind)
  const [id, setId] = useState('')
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (id && !busy) onCreate(id) }}>
      <label className="block space-y-1">
        <span>Contacto</span>
        <select className={selectClass} required value={id} disabled={busy} onChange={(event) => setId(event.target.value)}>
          <option value="">Selecciona un contacto</option>
          {page.items.map((item) => <option key={item.id} value={item.id}>{item.name || item.id}</option>)}
        </select>
      </label>
      <PageControls page={page} label="los contactos" />
      {!page.loading && !page.error && !page.items.length && <p>No hay registros de este tipo en el CRM.</p>}
      <Button type="submit" disabled={!id || busy}>{busy ? 'Guardando…' : 'Crear prueba interna'}</Button>
    </form>
  )
}

function AgentPicker({ companyId, current, busy, onAssign }: {
  companyId: string
  current: string | null
  busy: boolean
  onAssign: (id: string) => void
}) {
  const page = usePage<Option>(companyId, 'agents')
  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span>Agente asignado</span>
        <select className={selectClass} value={current ?? ''} disabled={busy} onChange={(event) => onAssign(event.target.value)}>
          <option value="" disabled>Sin asignar</option>
          {current && !page.items.some((agent) => agent.id === current) && <option value={current}>{current}</option>}
          {page.items.map((agent) => <option key={agent.id} value={agent.id}>{agent.name || agent.id}</option>)}
        </select>
      </label>
      <PageControls page={page} label="los agentes" />
      {!page.loading && !page.error && !page.items.length && <p>No hay agentes disponibles.</p>}
    </div>
  )
}
