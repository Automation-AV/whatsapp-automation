'use client'

import { useState } from 'react'
import { useUserProfile } from '@/hooks/useUserProfile'
import { selectPlan } from '@/lib/subscriptionService'

const plans = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    description: 'Ideal para pruebas y piloto.',
    features: ['1 agente', '100 mensajes WhatsApp', 'Calendario básico']
  },
  {
    id: 'starter',
    name: 'Starter',
    price: '$49',
    description: 'Para equipos pequeños y operaciones iniciales.',
    features: ['3 agentes', '1000 mensajes WhatsApp', 'Agenda profesional']
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$149',
    description: 'Para empresas con ventas y soporte activos.',
    features: ['10 agentes', '5,000 mensajes WhatsApp', 'Integración avanzada']
  }
]

export default function SubscriptionsPage() {
  const { profile, loading } = useUserProfile()
  const [status, setStatus] = useState('')

  async function handleSelectPlan(planId: string) {
    if (!profile?.companyId) {
      setStatus('No se ha encontrado la empresa asociada.')
      return
    }

    try {
      setStatus('Actualizando plan...')
      await selectPlan(planId)
      setStatus(`Plan ${planId} seleccionado correctamente.`)
    } catch (error) {
      console.error(error)
      setStatus('No se pudo actualizar el plan.')
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950 text-slate-100 p-8">Cargando planes...</div>
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
          <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">Suscripciones</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Planes SaaS para tu empresa</h1>
          <p className="mt-4 text-slate-300">Elige el plan que mejor se adapte al flujo de tu empresa y controla el uso mensual de OpenAI y WhatsApp.</p>
          {profile?.profile.name ? <p className="mt-3 text-slate-300">Empresa conectada: {profile.profile.name}</p> : null}
        </header>

        <section className="grid gap-6 md:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-white">{plan.name}</h2>
                  <p className="mt-2 text-slate-400">{plan.description}</p>
                </div>
                <div className="rounded-3xl bg-slate-950/70 px-5 py-3 text-2xl font-semibold text-white">{plan.price}</div>
              </div>
              <ul className="mt-6 space-y-3 text-slate-300">
                {plan.features.map((item) => (
                  <li key={item} className="rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3">{item}</li>
                ))}
              </ul>
              <button
                onClick={() => handleSelectPlan(plan.id)}
                className="mt-8 w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Seleccionar plan
              </button>
            </article>
          ))}
        </section>

        {status ? <p className="text-center text-slate-300">{status}</p> : null}
      </div>
    </main>
  )
}
