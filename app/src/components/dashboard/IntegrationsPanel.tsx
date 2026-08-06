'use client'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import ActionButton from '@/components/ui/ActionButton'
import StatusBadge from '@/components/ui/StatusBadge'
import {
  launchMetaEmbeddedSignup,
  loadOfficialMetaSdk,
} from '@/lib/metaEmbeddedSignupClient'
import { validateMetaEnvironmentPreflight } from '@/lib/metaEnvironmentPreflight'
import {
  completeWhatsAppEmbeddedSignup,
  startWhatsAppEmbeddedSignup,
} from '@/lib/whatsappEmbeddedSignupApi'
import {
  canManageWhatsAppIntegration,
  INITIAL_EMBEDDED_SIGNUP_STATE,
  WhatsAppEmbeddedSignupFlow,
  type EmbeddedSignupUiState,
} from '@/lib/whatsappEmbeddedSignupFlow'
import type {
  DashboardWhatsAppIntegration,
  WorkspaceRole,
} from '@/types/dashboard'

interface IntegrationsPanelProps {
  companyId: string
  userRole: WorkspaceRole
  whatsapp: DashboardWhatsAppIntegration
  calendarEnabled: boolean
  onRefresh: () => Promise<void>
}

const FLOW_DEPENDENCIES = {
  start: startWhatsAppEmbeddedSignup,
  launchMeta: (configuration: Parameters<
    typeof launchMetaEmbeddedSignup
  >[0], signal: AbortSignal) => launchMetaEmbeddedSignup(
    configuration,
    { signal },
  ),
  complete: completeWhatsAppEmbeddedSignup,
}

const BUSY_PHASES = new Set([
  'loading',
  'waiting_meta',
  'completing',
])

export default function IntegrationsPanel({
  companyId,
  userRole,
  whatsapp,
  calendarEnabled,
  onRefresh,
}: IntegrationsPanelProps) {
  const preflight = useMemo(() => validateMetaEnvironmentPreflight(), [])
  const initiallyConnected = whatsapp.connectionStatus === 'connected'
  const [flowState, setFlowState] = useState<EmbeddedSignupUiState>(
    initiallyConnected
      ? connectedUiState()
      : INITIAL_EMBEDDED_SIGNUP_STATE,
  )
  const activeRun = useRef<Promise<string> | null>(null)
  const authorized = canManageWhatsAppIntegration(userRole)
  const connected = initiallyConnected || flowState.phase === 'connected'
  const busy = BUSY_PHASES.has(flowState.phase)
  const flow = useMemo(
    () => new WhatsAppEmbeddedSignupFlow(
      companyId,
      userRole,
      FLOW_DEPENDENCIES,
    ),
    [companyId, userRole],
  )

  useEffect(() => () => flow.dispose(), [flow])

  useEffect(() => {
    if (!authorized || connected || !preflight.ready) return
    void loadOfficialMetaSdk().catch(() => {
      // The click path retries and presents only a sanitized error if needed.
    })
  }, [authorized, connected, preflight.ready])

  useEffect(() => {
    if (whatsapp.connectionStatus === 'connected') {
      setFlowState(connectedUiState())
    }
  }, [whatsapp.connectionStatus])

  const beginConnection = () => {
    if (activeRun.current || busy || connected || !authorized || !preflight.ready) return
    const run = flow.begin(setFlowState)
    activeRun.current = run
    void run.then(async (phase) => {
      if (phase === 'connected') {
        try {
          await onRefresh()
        } catch {
          // The confirmed local state remains safe; refresh can be retried.
        }
      }
    }).finally(() => {
      if (activeRun.current === run) activeRun.current = null
    })
  }

  const refreshState = () => {
    void onRefresh()
  }

  return (
    <section
      className="rounded-3xl border border-ava-border bg-ava-surface/70 p-4 sm:p-6"
      aria-labelledby="integrations-heading"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
          Conectividad
        </p>

        <h2
          id="integrations-heading"
          className="mt-2 text-lg font-semibold text-ava-text"
        >
          Integraciones
        </h2>

        <p className="mt-2 text-sm text-ava-textSecondary">
          Estado de los servicios conectados al workspace.
        </p>
      </div>

      <div className="mt-6 space-y-3">
        <div className="rounded-2xl border border-ava-border bg-ava-background/50 p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ava-text">
                WhatsApp Business
              </p>

              <p className="mt-1 text-xs leading-5 text-ava-textMuted">
                Conexión oficial de Meta manteniendo el uso de WhatsApp Business mediante Coexistence.
              </p>
            </div>

            <StatusBadge status={whatsappBadgeStatus(
              connected ? 'connected' : whatsapp.connectionStatus,
            )}>
              {connected
                ? 'Conectado'
                : connectionStatusLabel(whatsapp.connectionStatus)}
            </StatusBadge>
          </div>

          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <IntegrationDetail
              label="Modo"
              value={modeLabel(
                whatsapp.connectionStatus === 'connected'
                  ? whatsapp.mode
                  : flowState.phase === 'connected'
                    ? 'coexistence'
                    : whatsapp.mode,
              )}
            />
            <IntegrationDetail
              label="WABA"
              value={whatsapp.wabaIdMasked || 'No disponible'}
            />
            <IntegrationDetail
              label="Número"
              value={whatsapp.phoneNumberIdMasked || 'No disponible'}
            />
            <IntegrationDetail
              label="Última validación"
              value={formatDate(whatsapp.lastValidatedAt)}
            />
          </dl>

          <div className="mt-4 rounded-xl border border-ava-border/70 bg-ava-surface/50 p-3 sm:p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-ava-textMuted">
                Preflight del entorno Meta
              </p>
              <StatusBadge status={preflight.ready ? 'success' : 'danger'}>
                {preflight.ready ? 'Configuración lista' : 'Configuración no válida'}
              </StatusBadge>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs">
              {preflight.checks.map((check) => (
                <li key={check.key} className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-ava-textSecondary">{check.label}</span>
                  <span className={check.passed ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
                    {check.passed ? '✓ Pass' : '✕ Fail'}
                    {check.valueMasked ? ` (${check.valueMasked})` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className={[
              'mt-5 rounded-xl border px-4 py-3 text-sm leading-6',
              flowState.phase === 'error' || (!preflight.ready && flowState.phase === 'idle')
                ? 'border-rose-400/20 bg-rose-400/10 text-rose-100'
                : 'border-cyan-400/15 bg-cyan-400/5 text-ava-textSecondary',
            ].join(' ')}
            role={flowState.phase === 'error' || (!preflight.ready && flowState.phase === 'idle') ? 'alert' : 'status'}
            aria-live={flowState.phase === 'error' || (!preflight.ready && flowState.phase === 'idle') ? 'assertive' : 'polite'}
            aria-atomic="true"
          >
            <div className="flex items-start gap-3">
              {busy && (
                <span
                  className="mt-1 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-cyan-300 border-r-transparent"
                  aria-hidden="true"
                />
              )}
              <p>{!preflight.ready && flowState.phase === 'idle' ? preflight.message : flowState.message}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            {authorized && !connected && (
              <ActionButton
                type="button"
                variant="primary"
                loading={busy}
                disabled={busy || !flowState.retryAllowed || !preflight.ready}
                onClick={beginConnection}
                className="w-full justify-center sm:w-auto"
              >
                Conectar WhatsApp Business
              </ActionButton>
            )}

            {authorized && (
              flowState.phase === 'loading'
              || flowState.phase === 'waiting_meta'
            ) && (
              <ActionButton
                type="button"
                variant="ghost"
                onClick={() => flow.cancel()}
                className="w-full justify-center sm:w-auto"
              >
                Cancelar conexión
              </ActionButton>
            )}

            {authorized
              && flowState.phase === 'error'
              && !flowState.retryAllowed && (
              <ActionButton
                type="button"
                variant="secondary"
                onClick={refreshState}
                className="w-full justify-center sm:w-auto"
              >
                Actualizar estado
              </ActionButton>
            )}

            {!authorized && (
              <p className="text-xs leading-5 text-ava-textMuted">
                Solo propietarios y administradores pueden iniciar esta conexión.
              </p>
            )}
          </div>
        </div>

        <IntegrationRow
          name="Google Calendar"
          description="Agenda y programación de citas"
          status={calendarEnabled ? 'success' : 'neutral'}
          statusLabel={calendarEnabled ? 'Activo' : 'No conectado'}
        />

        <IntegrationRow
          name="Firebase Runtime"
          description="Autenticación, datos y funciones"
          status="success"
          statusLabel="Operativo"
        />
      </div>
    </section>
  )
}

function IntegrationDetail({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border border-ava-border/70 bg-ava-surface/50 p-3">
      <dt className="text-ava-textMuted">{label}</dt>
      <dd className="mt-1 font-medium text-ava-text">{value}</dd>
    </div>
  )
}

function IntegrationRow({
  name,
  description,
  status,
  statusLabel,
}: {
  name: string
  description: string
  status: 'success' | 'neutral'
  statusLabel: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-ava-border bg-ava-background/50 p-4">
      <div>
        <p className="text-sm font-semibold text-ava-text">{name}</p>
        <p className="mt-1 text-xs text-ava-textMuted">{description}</p>
      </div>
      <StatusBadge status={status}>{statusLabel}</StatusBadge>
    </div>
  )
}

function connectedUiState(): EmbeddedSignupUiState {
  return {
    phase: 'connected',
    message: 'WhatsApp Business está conectado y validado.',
    retryAllowed: false,
  }
}

function whatsappBadgeStatus(
  status: DashboardWhatsAppIntegration['connectionStatus'],
): 'success' | 'warning' | 'neutral' | 'danger' {
  if (status === 'connected') return 'success'
  if (status === 'pending') return 'warning'
  if (status === 'error' || status === 'expired') return 'danger'
  return 'neutral'
}

function connectionStatusLabel(
  status: DashboardWhatsAppIntegration['connectionStatus'],
): string {
  const labels = {
    disconnected: 'No conectado',
    pending: 'Pendiente',
    connected: 'Conectado',
    error: 'Error',
    expired: 'Expirado',
  }
  return labels[status]
}

function modeLabel(
  mode: DashboardWhatsAppIntegration['mode'],
): string {
  const labels = {
    legacy: 'Legacy',
    cloud_api: 'Cloud API',
    coexistence: 'Coexistence',
  }
  return labels[mode]
}

function formatDate(value: string | null): string {
  if (!value) return 'Sin validar'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Sin validar'
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
