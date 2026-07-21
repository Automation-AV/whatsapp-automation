'use client'

import { useEffect, useState } from 'react'
import { useUserProfile } from '@/hooks/useUserProfile'
import { createLead, fetchLeads } from '@/lib/crmService'

export default function CrmPage() {
  const { profile, loading } = useUserProfile()
  const [leads, setLeads] = useState<any[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (profile?.companyId) {
      loadLeads()
    }
  }, [profile])

  async function loadLeads() {
    try {
      const result = await fetchLeads()
      setLeads(result)
    } catch (error) {
      console.error(error)
    }
  }

  async function handleCreateLead(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile?.companyId) {
      setStatus('No se ha encontrado la empresa asociada.')
      return
    }

    try {
      await createLead({ name, email, phone, source: 'manual' })
      setName('')
      setEmail('')
      setPhone('')
      setStatus('Lead creado correctamente.')
      await loadLeads()
    } catch (error) {
      console.error(error)
      setStatus('Error creando lead.')
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950 text-slate-100 p-8">Cargando CRM...</div>
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
          <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">CRM</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Leads y clientes</h1>
          {status ? <p className="mt-3 text-slate-300">{status}</p> : null}
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.2fr,0.8fr]">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">Crear lead</h2>
            <form onSubmit={handleCreateLead} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm text-slate-400">Nombre</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100" />
              </div>
              <div>
                <label className="block text-sm text-slate-400">Email</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100" />
              </div>
              <div>
                <label className="block text-sm text-slate-400">Teléfono</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100" />
              </div>
              <button className="rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400">Crear lead</button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">Leads recientes</h2>
            <div className="mt-6 space-y-4">
              {leads.map((lead) => (
                <div key={lead.id} className="rounded-3xl border border-slate-800 bg-slate-950/60 p-4">
                  <p className="font-semibold text-white">{lead.name}</p>
                  <p className="text-sm text-slate-400">{lead.email}</p>
                  <p className="text-sm text-slate-400">{lead.phone}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
