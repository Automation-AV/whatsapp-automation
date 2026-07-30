"use client";

import Link from "next/link";

import EnterprisePageHeader from "@/components/layout/EnterprisePageHeader";
import { useAppShellRuntime } from "@/components/shell/AppShellContext";
import ActionButton from "@/components/ui/ActionButton";
import Card from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import StatusBadge from "@/components/ui/StatusBadge";

function formatPlan(plan: string) {
  return plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : "Starter";
}

function formatRole(role: string) {
  const roles: Record<string, string> = {
    owner: "Propietario",
    admin: "Administrador",
    manager: "Responsable",
    agent: "Agente",
    viewer: "Consulta",
  };

  return roles[role] ?? role;
}

export default function DashboardPage() {
  const { runtime, loading, error, refresh } = useAppShellRuntime();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-ava-border border-t-cyan-400" />

        <p className="mt-5 text-sm text-ava-textSecondary">
          Cargando centro de operaciones...
        </p>
      </div>
    );
  }

  if (error || !runtime) {
    return (
      <Card className="border-rose-400/20 p-8">
        <StatusBadge status="danger">Error del sistema</StatusBadge>

        <h1 className="mt-5 text-2xl font-semibold text-ava-text">
          No se pudo cargar el Dashboard
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-rose-200">
          {error || "No existe información disponible para este workspace."}
        </p>

        <div className="mt-6">
          <ActionButton type="button" onClick={() => void refresh()}>
            Reintentar
          </ActionButton>
        </div>
      </Card>
    );
  }

  const whatsappOperational =
    runtime.integrations.whatsapp.enabled &&
    runtime.integrations.whatsapp.configured;

  const calendarOperational = runtime.integrations.calendar.enabled;

  const activeIntegrations = [whatsappOperational, calendarOperational].filter(
    Boolean,
  ).length;

  return (
    <div className="space-y-8">
      <div className="ava-enter">
        <EnterprisePageHeader
          eyebrow="AVA OS · Command Center"
          title={`Bienvenido a ${runtime.company.name}`}
          description="Supervisa tu operación, gestiona clientes y coordina agentes inteligentes desde un único espacio empresarial."
          actions={
            <>
              <Link href="/crm">
                <ActionButton>Abrir CRM</ActionButton>
              </Link>

              <Link href="/agents">
                <ActionButton
                  variant="secondary"
                  className="border-cyan-400/40 bg-teal-500/15"
                >
                  Gestionar agentes
                </ActionButton>
              </Link>
            </>
          }
        />
      </div>

      <section
        aria-label="Indicadores principales"
        className="grid gap-5 md:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          title="Workspace"
          value="Activo"
          change="Operación disponible"
          icon={<span className="text-xl font-bold text-cyan-100">AV</span>}
        />

        <StatCard
          title="Integraciones"
          value={`${activeIntegrations}/2`}
          change="Servicios conectados"
          icon={<span className="text-xl font-bold text-cyan-200">IN</span>}
        />

        <StatCard
          title="Plan actual"
          value={formatPlan(runtime.company.plan)}
          change="Suscripción empresarial"
          icon={<span className="text-xl font-bold text-cyan-100">PL</span>}
        />

        <StatCard
          title="Acceso"
          value={formatRole(runtime.user.role)}
          change="Rol dentro del workspace"
          icon={<span className="text-xl font-bold text-cyan-200">ID</span>}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card className="overflow-hidden p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300">
                Inteligencia operativa
              </p>

              <h2 className="mt-3 text-2xl font-semibold text-ava-text">
                Resumen del workspace
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-ava-textSecondary">
                AVA OS mantiene centralizada la operación de la empresa y
                prepara cada módulo para trabajar con clientes, conversaciones y
                asistentes inteligentes.
              </p>
            </div>

            <StatusBadge status="success">Sistema activo</StatusBadge>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-ava-border bg-ava-surface/70 p-5">
              <p className="text-sm font-medium text-ava-text">
                CRM empresarial
              </p>

              <p className="mt-2 text-sm leading-6 text-ava-textSecondary">
                Registra prospectos y organiza oportunidades comerciales.
              </p>

              <Link
                href="/crm"
                className="mt-5 inline-flex text-sm font-semibold text-cyan-300 transition hover:text-cyan-100"
              >
                Gestionar leads →
              </Link>
            </div>

            <div className="rounded-2xl border border-ava-border bg-ava-surface/70 p-5">
              <p className="text-sm font-medium text-ava-text">Agentes de IA</p>

              <p className="mt-2 text-sm leading-6 text-ava-textSecondary">
                Configura asistentes para ventas, soporte y atención.
              </p>

              <Link
                href="/agents"
                className="mt-5 inline-flex text-sm font-semibold text-cyan-300 transition hover:text-cyan-100"
              >
                Ver agentes →
              </Link>
            </div>

            <div className="rounded-2xl border border-ava-border bg-ava-surface/70 p-5">
              <p className="text-sm font-medium text-ava-text">
                Conversaciones
              </p>

              <p className="mt-2 text-sm leading-6 text-ava-textSecondary">
                Consulta el historial operativo del canal de WhatsApp.
              </p>

              <Link
                href="/conversations"
                className="mt-5 inline-flex text-sm font-semibold text-cyan-300 transition hover:text-cyan-100"
              >
                Abrir bandeja →
              </Link>
            </div>
          </div>
        </Card>

        <Card className="p-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300">
                Workspace
              </p>

              <h2 className="mt-3 text-xl font-semibold text-ava-text">
                Información general
              </h2>
            </div>

            <StatusBadge status="success">Activa</StatusBadge>
          </div>

          <dl className="mt-6 divide-y divide-ava-border">
            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="text-sm text-ava-textSecondary">Empresa</dt>

              <dd className="text-right text-sm font-semibold text-ava-text">
                {runtime.company.name}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="text-sm text-ava-textSecondary">Plan</dt>

              <dd className="text-sm font-semibold text-ava-text">
                {formatPlan(runtime.company.plan)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="text-sm text-ava-textSecondary">Rol</dt>

              <dd className="text-sm font-semibold text-ava-text">
                {formatRole(runtime.user.role)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <dt className="text-sm text-ava-textSecondary">Estado</dt>

              <dd>
                <StatusBadge status="success">Operativa</StatusBadge>
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section>
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300">
            Integraciones
          </p>

          <h2 className="mt-2 text-2xl font-semibold text-ava-text">
            Estado de servicios
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-5">
              <div>
                <h3 className="text-lg font-semibold text-ava-text">
                  WhatsApp Business
                </h3>

                <p className="mt-2 text-sm leading-6 text-ava-textSecondary">
                  Canal para atención, ventas y automatización de mensajes.
                </p>
              </div>

              <StatusBadge status={whatsappOperational ? "success" : "warning"}>
                {whatsappOperational ? "Operativo" : "Pendiente"}
              </StatusBadge>
            </div>

            <Link
              href="/conversations"
              className="mt-6 inline-flex text-sm font-semibold text-cyan-300 transition hover:text-cyan-200"
            >
              Ver conversaciones →
            </Link>
          </Card>

          <Card className="p-6">
            <div className="flex items-start justify-between gap-5">
              <div>
                <h3 className="text-lg font-semibold text-ava-text">
                  Google Calendar
                </h3>

                <p className="mt-2 text-sm leading-6 text-ava-textSecondary">
                  Agenda para disponibilidad, citas y confirmaciones.
                </p>
              </div>

              <StatusBadge status={calendarOperational ? "success" : "neutral"}>
                {calendarOperational ? "Habilitado" : "No conectado"}
              </StatusBadge>
            </div>

            <p className="mt-6 text-sm text-ava-textMuted">
              La configuración avanzada estará disponible desde Integraciones.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
