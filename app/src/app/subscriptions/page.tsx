'use client'

import { useState } from 'react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import Section from '@/components/layout/Section'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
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
    return <div className="py-16 text-center text-ava-textSecondary">Cargando planes...</div>
  }

  return (
    <PageContainer>
      <PageHeader
        title="Planes y suscripción"
        subtitle="Elige el plan que mejor se adapte al flujo de tu empresa y controla el uso mensual de OpenAI y WhatsApp."
        actions={profile?.profile.name ? <Badge color="blue">{profile.profile.name}</Badge> : undefined}
      />

      <Section title="Planes disponibles">
        <div className="grid gap-6 md:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className="rounded-3xl border border-ava-border bg-ava-surface/70 p-8 transition hover:border-cyan-400/30">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-ava-text">{plan.name}</h2>
                  <p className="mt-2 text-ava-textSecondary">{plan.description}</p>
                </div>
                <div className="rounded-2xl bg-ava-background/70 px-5 py-3 text-2xl font-semibold text-ava-text">{plan.price}</div>
              </div>
              <ul className="mt-6 space-y-3 text-ava-textSecondary">
                {plan.features.map((item) => (
                  <li key={item} className="rounded-2xl border border-ava-border bg-ava-background/50 px-4 py-3">{item}</li>
                ))}
              </ul>
              <Button
                onClick={() => handleSelectPlan(plan.id)}
                className="mt-8 w-full"
              >
                Seleccionar plan
              </Button>
            </article>
          ))}
        </div>
      </Section>

      {status ? <p className="text-center text-ava-textSecondary">{status}</p> : null}
    </PageContainer>
  )
}
