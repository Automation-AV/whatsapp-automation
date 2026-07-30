import Link from "next/link";

const products = [
  {
    name: "AVA CRM",
    description:
      "Centraliza leads, clientes, oportunidades y actividad comercial en un único espacio.",
    code: "CRM",
  },
  {
    name: "AVA Agents",
    description:
      "Despliega agentes inteligentes para ventas, atención, soporte y operaciones.",
    code: "AI",
  },
  {
    name: "AVA WhatsApp",
    description:
      "Gestiona conversaciones, respuestas automáticas y seguimiento de clientes.",
    code: "WA",
  },
  {
    name: "AVA Automation",
    description:
      "Conecta procesos, eventos y acciones mediante flujos empresariales automatizados.",
    code: "AU",
  },
  {
    name: "AVA Voice",
    description:
      "Atiende llamadas, cualifica oportunidades y agenda citas mediante inteligencia artificial.",
    code: "VO",
  },
  {
    name: "AVA Analytics",
    description:
      "Convierte la actividad de tu empresa en métricas claras y decisiones accionables.",
    code: "AN",
  },
];

const industries = [
  "Clínicas",
  "Inmobiliarias",
  "Gestorías",
  "Restaurantes",
  "Constructoras",
  "Despachos profesionales",
];

const integrations = [
  "WhatsApp",
  "Google Calendar",
  "Correo electrónico",
  "Firebase",
  "OpenAI",
  "Holded",
];

const plans = [
  {
    name: "Starter",
    description: "Para negocios que comienzan a automatizar su operación.",
    features: [
      "1 workspace empresarial",
      "CRM básico",
      "1 agente de IA",
      "Canal de WhatsApp",
    ],
  },
  {
    name: "Professional",
    description: "Para equipos que necesitan crecer con procesos conectados.",
    features: [
      "Hasta 5 agentes de IA",
      "Automatizaciones avanzadas",
      "CRM empresarial",
      "Integraciones",
    ],
    featured: true,
  },
  {
    name: "Enterprise",
    description:
      "Para organizaciones con operaciones complejas y múltiples equipos.",
    features: [
      "Agentes ilimitados",
      "Gobierno y permisos",
      "Integraciones personalizadas",
      "Soporte prioritario",
    ],
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-ava-background text-ava-text">
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute left-[-12rem] top-[-10rem] h-[34rem] w-[34rem] rounded-full bg-teal-500/20 blur-[140px]" />
        <div className="absolute right-[-12rem] top-[10rem] h-[30rem] w-[30rem] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute bottom-[-15rem] left-[35%] h-[30rem] w-[30rem] rounded-full bg-cyan-600/10 blur-[140px]" />
      </div>

      <div className="relative">
        <header className="border-b border-ava-border/80 bg-ava-background/70 backdrop-blur-2xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-8">
            <Link href="/" className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-teal-500/30 to-cyan-400/10 text-sm font-bold text-white shadow-lg shadow-cyan-950/30">
                AV
              </span>

              <div>
                <p className="text-base font-bold tracking-wide text-ava-text">
                  AVA OS
                </p>

                <p className="text-[10px] uppercase tracking-[0.24em] text-ava-textMuted">
                  Automation A&amp;V
                </p>
              </div>
            </Link>

            <nav className="hidden items-center gap-8 text-sm text-ava-textSecondary lg:flex">
              <a href="#plataforma" className="transition hover:text-white">
                Plataforma
              </a>

              <a href="#sectores" className="transition hover:text-white">
                Sectores
              </a>

              <a href="#integraciones" className="transition hover:text-white">
                Integraciones
              </a>

              <a href="#planes" className="transition hover:text-white">
                Planes
              </a>
            </nav>

            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="hidden rounded-2xl border border-ava-border px-5 py-3 text-sm font-medium text-ava-text transition hover:border-cyan-400/50 hover:bg-ava-panel sm:inline-flex"
              >
                Iniciar sesión
              </Link>

              <Link
                href="/register"
                className="rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-950/30 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-cyan-950/40"
              >
                Crear cuenta
              </Link>
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-7xl px-6 pb-24 pt-20 lg:px-8 lg:pb-32 lg:pt-28">
          <div className="grid items-center gap-16 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="inline-flex items-center gap-3 rounded-full border border-cyan-400/20 bg-teal-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-100">
                <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_16px_rgba(103,232,249,0.9)]" />
                Enterprise AI Operating System
              </div>

              <h1 className="mt-8 max-w-5xl text-5xl font-bold leading-[1.04] tracking-[-0.04em] text-white sm:text-6xl lg:text-7xl">
                Tu empresa.
                <span className="block bg-gradient-to-r from-cyan-300 via-cyan-200 to-cyan-300 bg-clip-text text-transparent">
                  Coordinada por inteligencia.
                </span>
              </h1>

              <p className="mt-7 max-w-2xl text-lg leading-8 text-ava-textSecondary sm:text-xl">
                AVA OS conecta personas, agentes de IA, automatizaciones,
                clientes y conocimiento empresarial desde una plataforma segura,
                explicable y escalable.
              </p>

              <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 px-7 py-4 text-sm font-semibold text-white shadow-2xl shadow-cyan-950/40 transition hover:-translate-y-1"
                >
                  Empezar con AVA OS
                </Link>

                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center rounded-2xl border border-ava-border bg-ava-panel/70 px-7 py-4 text-sm font-semibold text-ava-text backdrop-blur-xl transition hover:border-cyan-400/40 hover:bg-ava-panelHover"
                >
                  Ver plataforma
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4 text-sm text-ava-textMuted">
                <span>Sin infraestructura compleja</span>
                <span>Preparado para múltiples empresas</span>
                <span>Automatización centralizada</span>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 rounded-[38px] bg-gradient-to-br from-teal-500/25 to-cyan-400/10 blur-3xl" />

              <div className="relative overflow-hidden rounded-[34px] border border-cyan-400/20 bg-gradient-to-br from-ava-panel to-ava-surface p-5 shadow-[0_35px_100px_rgba(0,0,0,0.45)]">
                <div className="flex items-center justify-between border-b border-ava-border pb-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-xs font-bold text-cyan-100">
                      AV
                    </span>

                    <div>
                      <p className="text-sm font-semibold text-white">
                        AVA Command Center
                      </p>

                      <p className="text-xs text-ava-textMuted">
                        Workspace operativo
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                    Sistema activo
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4">
                  {[
                    ["Leads activos", "128", "+18%"],
                    ["Conversaciones", "346", "+24%"],
                    ["Agentes IA", "6", "Operativos"],
                    ["Automatizaciones", "24", "Ejecutándose"],
                  ].map(([label, value, change]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-ava-border bg-ava-background/50 p-5"
                    >
                      <p className="text-xs uppercase tracking-[0.18em] text-ava-textMuted">
                        {label}
                      </p>

                      <p className="mt-3 text-3xl font-bold text-white">
                        {value}
                      </p>

                      <p className="mt-2 text-xs font-medium text-cyan-300">
                        {change}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-2xl border border-ava-border bg-ava-background/50 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Actividad inteligente
                      </p>

                      <p className="mt-1 text-xs text-ava-textMuted">
                        Operación de las últimas 24 horas
                      </p>
                    </div>

                    <span className="text-xs font-medium text-cyan-300">
                      En tiempo real
                    </span>
                  </div>

                  <div className="mt-5 space-y-3">
                    {[
                      "Agente de ventas cualificó 12 oportunidades",
                      "WhatsApp respondió 94 conversaciones",
                      "CRM registró 18 nuevos contactos",
                    ].map((activity) => (
                      <div
                        key={activity}
                        className="flex items-center gap-3 rounded-xl border border-ava-border/70 bg-ava-panel/60 px-4 py-3"
                      >
                        <span className="h-2 w-2 rounded-full bg-cyan-300" />

                        <p className="text-xs text-ava-textSecondary">
                          {activity}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="sectores"
          className="border-y border-ava-border bg-ava-panel/30"
        >
          <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
            <p className="text-center text-xs font-semibold uppercase tracking-[0.28em] text-ava-textMuted">
              Diseñado para empresas que necesitan crecer con eficiencia
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {industries.map((industry) => (
                <div
                  key={industry}
                  className="rounded-2xl border border-ava-border bg-ava-surface/70 px-4 py-4 text-center text-sm font-medium text-ava-textSecondary"
                >
                  {industry}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="plataforma"
          className="mx-auto max-w-7xl px-6 py-24 lg:px-8 lg:py-32"
        >
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">
              Plataforma modular
            </p>

            <h2 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Una sola plataforma para toda la operación.
            </h2>

            <p className="mt-6 text-lg leading-8 text-ava-textSecondary">
              Cada módulo de AVA OS trabaja de forma independiente y, al mismo
              tiempo, comparte datos, contexto y automatizaciones con el resto
              del sistema.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.name}
                className="group rounded-[28px] border border-ava-border bg-gradient-to-br from-ava-panel to-ava-surface p-7 shadow-xl shadow-black/10 transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:shadow-2xl hover:shadow-black/20"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/25 bg-teal-500/15 text-xs font-bold text-cyan-100">
                  {product.code}
                </div>

                <h3 className="mt-6 text-xl font-semibold text-white">
                  {product.name}
                </h3>

                <p className="mt-3 leading-7 text-ava-textSecondary">
                  {product.description}
                </p>

                <p className="mt-6 text-sm font-semibold text-cyan-300 transition group-hover:text-cyan-300">
                  Explorar módulo →
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          id="integraciones"
          className="border-y border-ava-border bg-ava-panel/30"
        >
          <div className="mx-auto grid max-w-7xl gap-12 px-6 py-24 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">
                Ecosistema conectado
              </p>

              <h2 className="mt-5 text-4xl font-bold tracking-tight text-white">
                Integra las herramientas que tu empresa ya utiliza.
              </h2>

              <p className="mt-6 text-lg leading-8 text-ava-textSecondary">
                AVA OS se convierte en la capa inteligente que coordina canales,
                sistemas y procesos sin obligarte a reemplazar toda tu
                infraestructura.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {integrations.map((integration) => (
                <div
                  key={integration}
                  className="flex min-h-28 items-center justify-center rounded-3xl border border-ava-border bg-gradient-to-br from-ava-panel to-ava-surface p-5 text-center text-sm font-semibold text-ava-text shadow-lg shadow-black/10"
                >
                  {integration}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="planes"
          className="mx-auto max-w-7xl px-6 py-24 lg:px-8 lg:py-32"
        >
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300">
              Planes escalables
            </p>

            <h2 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Empieza pequeño. Escala sin límites.
            </h2>

            <p className="mt-6 text-lg leading-8 text-ava-textSecondary">
              Selecciona la capacidad que necesita tu empresa hoy y amplíala
              cuando tu operación crezca.
            </p>
          </div>

          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={[
                  "relative rounded-[30px] border p-8",
                  "bg-gradient-to-br from-ava-panel to-ava-surface",
                  "shadow-2xl shadow-black/15",
                  plan.featured
                    ? "border-cyan-400/50 ring-1 ring-cyan-400/20"
                    : "border-ava-border",
                ].join(" ")}
              >
                {plan.featured ? (
                  <span className="absolute right-6 top-6 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-cyan-100">
                    Recomendado
                  </span>
                ) : null}

                <h3 className="text-2xl font-semibold text-white">
                  {plan.name}
                </h3>

                <p className="mt-4 min-h-14 text-sm leading-6 text-ava-textSecondary">
                  {plan.description}
                </p>

                <ul className="mt-8 space-y-4">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-3 text-sm text-ava-textSecondary"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/10 text-xs text-emerald-300">
                        ✓
                      </span>

                      {feature}
                    </li>
                  ))}
                </ul>

                <Link
                  href="/register"
                  className={[
                    "mt-9 inline-flex w-full items-center justify-center rounded-2xl px-5 py-3.5",
                    "text-sm font-semibold transition",
                    plan.featured
                      ? "bg-gradient-to-r from-teal-500 to-cyan-500 text-white hover:-translate-y-0.5"
                      : "border border-ava-border bg-ava-background/40 text-ava-text hover:border-cyan-400/40",
                  ].join(" ")}
                >
                  Comenzar
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8 lg:pb-32">
          <div className="relative overflow-hidden rounded-[36px] border border-cyan-400/20 bg-gradient-to-br from-teal-500/25 via-ava-panel to-cyan-500/10 px-8 py-16 text-center shadow-[0_40px_120px_rgba(0,0,0,0.35)] sm:px-14">
            <div className="absolute left-1/2 top-[-10rem] h-80 w-80 -translate-x-1/2 rounded-full bg-teal-500/20 blur-[110px]" />

            <div className="relative mx-auto max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-100">
                El futuro de tu operación empieza ahora
              </p>

              <h2 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
                Convierte tu empresa en una organización impulsada por IA.
              </h2>

              <p className="mt-6 text-lg leading-8 text-ava-textSecondary">
                Centraliza clientes, conversaciones, agentes y automatizaciones
                en un sistema preparado para crecer contigo.
              </p>

              <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">
                <Link
                  href="/register"
                  className="rounded-2xl bg-white px-7 py-4 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5"
                >
                  Crear cuenta
                </Link>

                <Link
                  href="/login"
                  className="rounded-2xl border border-white/15 bg-white/5 px-7 py-4 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Acceder a AVA OS
                </Link>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-ava-border">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 text-sm text-ava-textMuted sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <div>
              <p className="font-semibold text-ava-text">AVA OS</p>

              <p className="mt-1">
                Enterprise AI Operating System by Automation A&amp;V
              </p>
            </div>

            <div className="flex flex-wrap gap-6">
              <Link href="/login" className="transition hover:text-white">
                Iniciar sesión
              </Link>

              <Link href="/register" className="transition hover:text-white">
                Crear cuenta
              </Link>

              <a href="#plataforma" className="transition hover:text-white">
                Plataforma
              </a>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
