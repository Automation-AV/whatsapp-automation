import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-10 shadow-xl shadow-slate-950/20">
          <div className="space-y-6">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">Empleado Virtual IA</p>
              <h1 className="mt-4 text-4xl font-semibold text-white">SaaS multiempresa para agentes IA empresariales</h1>
              <p className="mt-4 max-w-3xl text-slate-300">
                Plataforma moderna para crear asistentes inteligentes en WhatsApp, CRM, agenda y soporte comercial.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Link href="/dashboard" className="rounded-2xl bg-emerald-500 px-5 py-4 text-center text-sm font-semibold text-slate-950 transition hover:bg-emerald-400">
                Ir al dashboard
              </Link>
              <Link href="/agents" className="rounded-2xl border border-slate-700 px-5 py-4 text-center text-sm font-semibold text-slate-200 transition hover:border-slate-500">
                Gestionar agentes IA
              </Link>
            </div>
          </div>
        </section>
        <section className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">Multiempresa</h2>
            <p className="mt-3 text-slate-300">
              Cada empresa tiene datos aislados, usuarios independientes y un espacio propio para configurar asistentes.
            </p>
          </article>
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">WhatsApp & Webhooks</h2>
            <p className="mt-3 text-slate-300">
              Registro de mensajes entrantes, envíos automáticos y webhooks para historial y respuestas.
            </p>
          </article>
          <article className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
            <h2 className="text-xl font-semibold text-white">Agenda inteligente</h2>
            <p className="mt-3 text-slate-300">
              Integración con Google Calendar para gestionar disponibilidad, citas y confirmaciones.
            </p>
          </article>
        </section>
      </div>
    </main>
  )
}
