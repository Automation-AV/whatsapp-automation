'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import Section from '@/components/layout/Section'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import DataTable from '@/components/ui/DataTable'
import Dropdown from '@/components/ui/Dropdown'
import InfoCard from '@/components/ui/InfoCard'
import Input from '@/components/ui/Input'
import Modal from '@/components/ui/Modal'
import SearchInput from '@/components/ui/SearchInput'
import { useUserProfile } from '@/hooks/useUserProfile'
import {
  createLead, fetchLeads, isLeadStatus, LEAD_STATUSES, updateLead,
  type CrmLead, type LeadStatus, type UpdateLeadInput,
} from '@/lib/crmService'

type LeadFilter = 'all' | LeadStatus
type LeadEdit = { lead: CrmLead; name: string; email: string; phone: string; status: LeadStatus | '' }

const STATUS_BADGES = {
  new: { label: 'Nuevo', color: 'green' },
  contacted: { label: 'Contactado', color: 'blue' },
  qualified: { label: 'Cualificado', color: 'blue' },
  won: { label: 'Ganado', color: 'green' },
  lost: { label: 'Perdido', color: 'red' },
} as const

export default function CrmPage() {
  const { profile, loading } = useUserProfile()
  const companyId = profile?.companyId
  const [leads, setLeads] = useState<CrmLead[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<LeadFilter>('all')
  const [filterOpen, setFilterOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [edit, setEdit] = useState<LeadEdit | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const loadLeads = useCallback(async () => {
    try {
      setStatusMessage('')
      setLeads(await fetchLeads())
    } catch (error) {
      console.error(error)
      setStatusMessage('No se pudieron cargar los leads.')
    }
  }, [])

  useEffect(() => {
    if (companyId) void loadLeads()
  }, [companyId, loadLeads])

  const visibleLeads = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    return leads.filter((lead) => {
      const matchesFilter = filter === 'all' || (lead.status || 'new') === filter
      const matchesQuery =
        !normalizedQuery ||
        [lead.name, lead.email, lead.phone]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(normalizedQuery))

      return matchesFilter && matchesQuery
    })
  }, [filter, leads, searchQuery])

  async function handleCreateLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!companyId) {
      setStatusMessage('No se ha encontrado la empresa asociada.')
      return
    }

    try {
      setSubmitting(true)
      await createLead({ name, email, phone, source: 'manual' })
      setName('')
      setEmail('')
      setPhone('')
      setCreateOpen(false)
      setStatusMessage('Lead creado correctamente.')
      await loadLeads()
    } catch (error) {
      console.error(error)
      setStatusMessage('No se pudo crear el lead.')
    } finally {
      setSubmitting(false)
    }
  }

  function openEdit(lead: CrmLead) {
    const status = lead.status || 'new'
    setEditError('')
    setStatusMessage('')
    setEdit({
      lead,
      name: lead.name || '',
      email: lead.email || '',
      phone: lead.phone || '',
      status: isLeadStatus(status) ? status : '',
    })
  }

  async function handleEditLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!edit || savingEdit) return
    if (!companyId) {
      setEditError('No se ha encontrado la empresa asociada.')
      return
    }

    const { lead, name, email, phone, status } = edit
    const changes: UpdateLeadInput = {}
    if (name !== (lead.name || '')) changes.name = name
    if (email !== (lead.email || '')) changes.email = email
    if (phone !== (lead.phone || '')) changes.phone = phone
    if (status && status !== (lead.status || 'new')) changes.status = status

    if (Object.keys(changes).length === 0) {
      setEdit(null)
      return
    }

    setSavingEdit(true)
    setEditError('')
    try {
      await updateLead(lead.id, changes)
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, ...changes } : item))
      setEdit(null)
      setStatusMessage('Lead actualizado correctamente.')
    } catch (error) {
      console.error(error)
      setEditError('No se pudo actualizar el lead. Inténtalo de nuevo.')
    } finally {
      setSavingEdit(false)
    }
  }

  const rows: Record<string, ReactNode>[] = visibleLeads.map((lead) => {
    const status = lead.status || 'new'
    const badge = isLeadStatus(status) ? STATUS_BADGES[status] : { label: status, color: 'yellow' as const }
    return {
      contact: (
        <div>
          <p className="font-semibold text-ava-text">{lead.name || 'Sin nombre'}</p>
          <p className="mt-1 text-xs text-ava-textMuted">{lead.email || 'Sin email'}</p>
        </div>
      ),
      phone: lead.phone || '—',
      source: lead.source || 'manual',
      status: <Badge color={badge.color}>{badge.label}</Badge>,
      actions: <Button variant="ghost" onClick={() => openEdit(lead)} aria-label={`Editar lead ${lead.name || 'sin nombre'}`}>Editar</Button>,
    }
  })

  if (loading) {
    return <div className="py-16 text-center text-ava-textSecondary">Cargando CRM...</div>
  }

  return (
    <PageContainer>
      <PageHeader
        title="CRM empresarial"
        subtitle="Gestiona leads, datos de contacto y oportunidades desde un único pipeline."
        actions={<Button onClick={() => setCreateOpen(true)}>Crear lead</Button>}
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <InfoCard title="Leads totales" value={leads.length} subtitle="Registros del workspace" />
        <InfoCard title="Nuevos" value={leads.filter((lead) => (lead.status || 'new') === 'new').length} subtitle="Pendientes de cualificación" />
        <InfoCard title="Resultados visibles" value={visibleLeads.length} subtitle="Según búsqueda y filtro" />
      </div>

      <Section title="Leads recientes">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar por nombre, email o teléfono"
            className="sm:min-w-80"
          />

          <div className="relative">
            <Button variant="ghost" onClick={() => setFilterOpen((open) => !open)}>
              Filtro: {filter === 'all' ? 'Todos' : STATUS_BADGES[filter].label}
            </Button>
            <Dropdown open={filterOpen}>
              {(['all', ...LEAD_STATUSES] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setFilter(option)
                    setFilterOpen(false)
                  }}
                  className="block w-full px-5 py-3 text-left text-sm text-ava-textSecondary transition hover:bg-ava-background hover:text-ava-text"
                >
                  {option === 'all' ? 'Todos los leads' : STATUS_BADGES[option].label}
                </button>
              ))}
            </Dropdown>
          </div>
        </div>

        {statusMessage ? (
          <p role="status" className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100">
            {statusMessage}
          </p>
        ) : null}

        <DataTable
          columns={[
            { key: 'contact', title: 'Contacto' },
            { key: 'phone', title: 'Teléfono' },
            { key: 'source', title: 'Origen' },
            { key: 'status', title: 'Estado' },
            { key: 'actions', title: 'Acciones' },
          ]}
          rows={rows}
        />
      </Section>

      <Modal open={createOpen} title="Crear nuevo lead" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateLead} className="space-y-4">
          <Input label="Nombre" value={name} onChange={(event) => setName(event.target.value)} required />
          <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          <Input label="Teléfono" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Creando...' : 'Crear lead'}</Button>
          </div>
        </form>
      </Modal>
      <Modal open={edit !== null} title="Editar lead" onClose={() => {
        if (!savingEdit) setEdit(null)
      }}>
        {edit && (
          <form onSubmit={handleEditLead} className="space-y-4" aria-busy={savingEdit}>
            <Input label="Nombre" aria-label="Nombre" value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} disabled={savingEdit} required />
            <Input label="Email" aria-label="Email" type="email" value={edit.email} onChange={(event) => setEdit({ ...edit, email: event.target.value })} disabled={savingEdit} />
            <Input label="Teléfono" aria-label="Teléfono" type="tel" value={edit.phone} onChange={(event) => setEdit({ ...edit, phone: event.target.value })} disabled={savingEdit} />
            <label className="block space-y-2 text-sm font-medium text-ava-textSecondary">
              <span>Estado comercial</span>
              <select
                value={edit.status}
                onChange={(event) => {
                  const value = event.target.value
                  if (isLeadStatus(value)) setEdit({ ...edit, status: value })
                }}
                disabled={savingEdit}
                className="w-full rounded-xl border border-ava-border bg-ava-surface px-4 py-3 text-ava-text focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              >
                {edit.status === '' && <option value="" disabled>{edit.lead.status}</option>}
                {LEAD_STATUSES.map((status) => (
                  <option key={status} value={status}>{STATUS_BADGES[status].label}</option>
                ))}
              </select>
            </label>
            {editError && <p role="alert" className="text-sm text-red-400">{editError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEdit(null)} disabled={savingEdit}>Cancelar</Button>
              <Button type="submit" disabled={savingEdit}>{savingEdit ? 'Guardando...' : 'Guardar cambios'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </PageContainer>
  )
}
