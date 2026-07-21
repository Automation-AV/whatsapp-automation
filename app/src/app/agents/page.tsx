const agents = [
  { id: 'recepcionista', title: 'Recepcionista IA', subtitle: 'Atiende llamadas y mensajes de clientes.' },
  { id: 'vendedor', title: 'Vendedor IA', subtitle: 'Gestiona ofertas y cierres comerciales.' },
  { id: 'soporte', title: 'Soporte IA', subtitle: 'Responde consultas técnicas y reclamos.' },
  { id: 'inmobiliaria', title: 'Agente inmobiliario', subtitle: 'Procesa consultas de propiedades y visitas.' }
]

export default function AgentsPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
          <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">Gestión de agentes IA</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Configuración de asistentes inteligentes</h1>
        </header>
        <section className="grid gap-6 md:grid-cols-2">
          {agents.map((agent) => (
            <article key={agent.id} className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 hover:border-emerald-400">
              <h2 className="text-xl font-semibold text-white">{agent.title}</h2>
              <p className="mt-3 text-slate-300">{agent.subtitle}</p>
              <div className="mt-6 flex items-center justify-between gap-4">
                <button className="rounded-2xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400">
                  Editar
                </button>
                <button className="rounded-2xl border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500">
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  )
}
