import Link from 'next/link'
import ActionButton from '@/components/ui/ActionButton'

const actions = [
  { href: '/agents/workspace', label: 'Nuevo agente IA' },
  { href: '/conversations', label: 'Abrir WhatsApp' },
  { href: '/crm', label: 'Nuevo lead' },
  { href: '/simulator', label: 'Abrir simulador' },
]

export default function QuickActions() {
  return (
    <section className="rounded-3xl border border-ava-border bg-ava-surface/70 p-6">
      <h2 className="text-lg font-semibold text-ava-text">
        Acciones rápidas
      </h2>

      <p className="mt-2 text-sm text-ava-textSecondary">
        Accede rápidamente a las funciones principales de AVA OS.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => (
          <Link key={action.href} href={action.href}>
            <ActionButton className="w-full">{action.label}</ActionButton>
          </Link>
        ))}
      </div>
    </section>
  )
}
