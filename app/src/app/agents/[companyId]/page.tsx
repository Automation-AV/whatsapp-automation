'use client'

import { useEffect, useState } from 'react'
import { fetchAgents, createAgent, updateAgent, removeAgent } from '@/lib/agentService'

interface AgentFormState {
  name: string
  type: 'recepcionista' | 'vendedor' | 'soporte' | 'administrativo' | 'inmobiliaria' | 'hotel' | 'ciberseguridad'
  description: string
  personality: string
  instructions: string
  enabled: boolean
  tools: string
}

const initialForm: AgentFormState = {
  name: '',
  type: 'recepcionista',
  description: '',
  personality: '',
  instructions: '',
  enabled: true,
  tools: 'whatsapp,calendar,email'
}

export default function AgentManagementPage() {
  const [agents, setAgents] = useState<any[]>([])
  const [form, setForm] = useState<AgentFormState>(initialForm)
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    loadAgents()
  }, [])

  async function loadAgents() {
    const data = await fetchAgents()
    setAgents(data)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (editingId) {
      await updateAgent(editingId, {
        ...form,
        tools: form.tools.split(',').map((tool) => tool.trim())
      })
      setEditingId(null)
    } else {
      await createAgent({
        ...form,
        tools: form.tools.split(',').map((tool) => tool.trim())
      })
    }
    setForm(initialForm)
    await loadAgents()
  }

  async function handleDelete(agentId: string) {
    await removeAgent(agentId)
    await loadAgents()
  }

  function editAgent(agent: any) {
    setEditingId(agent.id)
    setForm({
      name: agent.name,
      type: agent.type,
      description: agent.description,
      personality: agent.personality,
      instructions: agent.instructions,
      enabled: agent.enabled,
      tools: (agent.tools || []).join(',')
    })
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">Agentes IA</p>
              <h1 className="mt-3 text-3xl font-semibold text-white">Administrador de agentes</h1>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.2fr,0.8fr]">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">Crear / Editar agente</h2>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm text-slate-400">Nombre</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400">Tipo</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as AgentFormState['type'] })}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
                >
                  <option value="recepcionista">Recepcionista IA</option>
                  <option value="vendedor">Vendedor IA</option>
                  <option value="soporte">Soporte IA</option>
                  <option value="administrativo">Asistente administrativo</option>
                  <option value="inmobiliaria">Inmobiliaria</option>
                  <option value="hotel">Hotel rural</option>
                  <option value="ciberseguridad">Ciberseguridad</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-400">Descripción</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400">Personalidad</label>
                <textarea
                  value={form.personality}
                  onChange={(e) => setForm({ ...form, personality: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400">Instrucciones</label>
                <textarea
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400">Herramientas</label>
                <input
                  value={form.tools}
                  onChange={(e) => setForm({ ...form, tools: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
                  placeholder="whatsapp,calendar,email,crm"
                />
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-3 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                  />
                  Activo
                </label>
                <button className="rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400">
                  {editingId ? 'Actualizar agente' : 'Crear agente'}
                </button>
              </div>
            </form>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">Agentes existentes</h2>
            <div className="mt-6 space-y-4">
              {agents.map((agent) => (
                <div key={agent.id} className="rounded-3xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-white">{agent.name}</h3>
                      <p className="text-sm text-slate-400">{agent.type}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => editAgent(agent)}
                        className="rounded-2xl border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:border-emerald-400"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDelete(agent.id)}
                        className="rounded-2xl border border-rose-500 px-3 py-2 text-sm text-rose-400 hover:bg-rose-500/10"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 text-slate-300">{agent.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
