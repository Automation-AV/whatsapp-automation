import Link from 'next/link'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import Section from '@/components/layout/Section'
import Badge from '@/components/ui/Badge'
import InfoCard from '@/components/ui/InfoCard'

const agents = [
  { id: 'recepcionista', title: 'Recepcionista IA', subtitle: 'Atiende llamadas y mensajes de clientes.' },
  { id: 'vendedor', title: 'Vendedor IA', subtitle: 'Gestiona ofertas y cierres comerciales.' },
  { id: 'soporte', title: 'Soporte IA', subtitle: 'Responde consultas técnicas y reclamos.' },
  { id: 'inmobiliaria', title: 'Agente inmobiliario', subtitle: 'Procesa consultas de propiedades y visitas.' }
]

export default function AgentsPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Agentes inteligentes"
        subtitle="Configura asistentes especializados para atención, ventas y operaciones."
        actions={<Badge color="blue">{agents.length} plantillas</Badge>}
      />

      <InfoCard
        title="Centro de agentes"
        value="Listo para configurar"
        subtitle="Cada agente comparte el contexto y las herramientas autorizadas del workspace."
      />

      <Section title="Plantillas disponibles">
        <div className="grid gap-6 md:grid-cols-2">
          {agents.map((agent) => (
            <article key={agent.id} className="rounded-3xl border border-ava-border bg-ava-surface/70 p-6 transition hover:border-cyan-400/30">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-ava-text">{agent.title}</h2>
                  <p className="mt-3 text-ava-textSecondary">{agent.subtitle}</p>
                </div>
                <Badge>Disponible</Badge>
              </div>
              <Link
                href="/agents/workspace"
                className="mt-6 inline-flex rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
              >
                Configurar agente
              </Link>
            </article>
          ))}
        </div>
      </Section>
    </PageContainer>
  )
}
