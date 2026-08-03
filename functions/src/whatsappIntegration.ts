import * as admin from 'firebase-admin'

import type {
  PublicWhatsAppIntegration,
  WhatsAppConnectionStatus,
  WhatsAppIntegration,
  WhatsAppIntegrationDate,
  WhatsAppIntegrationMode,
} from './types'

const MODES: readonly WhatsAppIntegrationMode[] = [
  'legacy',
  'cloud_api',
  'coexistence',
]

const CONNECTION_STATUSES: readonly WhatsAppConnectionStatus[] = [
  'disconnected',
  'pending',
  'connected',
  'error',
  'expired',
]

export interface WhatsAppIntegrationStore {
  getCompany(companyId: string): Promise<Record<string, unknown> | null>
  getCredentialDocument(companyId: string): Promise<Record<string, unknown> | null>
}

export interface WhatsAppCredentialEnvironment {
  META_ACCESS_TOKEN?: string
  META_APP_SECRET?: string
}

export type WhatsAppCredentialSource =
  | {
      kind: 'legacy_global'
      credentials: {
        accessToken: string
        appSecret: string
      } | null
    }
  | {
      kind: 'secret_reference'
      tokenSecretRef: string
    }
  | {
      kind: 'missing_secret_reference'
    }

export interface WhatsAppServerConfiguration {
  companyId: string
  integration: WhatsAppIntegration
  credentialSource: WhatsAppCredentialSource
}

export interface WhatsAppDashboardView {
  enabled: boolean
  configured: boolean
  mode: WhatsAppIntegrationMode
  connectionStatus: WhatsAppConnectionStatus
  wabaIdMasked: string | null
  phoneNumberIdMasked: string | null
  tokenExpiresAt: string | null
  subscribedAt: string | null
  lastValidatedAt: string | null
  updatedAt: string | null
}

export function createDefaultWhatsAppIntegration(
  updatedAt: WhatsAppIntegrationDate,
): PublicWhatsAppIntegration {
  return {
    enabled: false,
    mode: 'legacy',
    connectionStatus: 'disconnected',
    wabaId: null,
    phoneNumberId: null,
    tokenExpiresAt: null,
    subscribedAt: null,
    permissions: [],
    lastValidatedAt: null,
    updatedAt,
  }
}

export function normalizeWhatsAppIntegration(
  publicValue: unknown,
  credentialValue?: unknown,
): WhatsAppIntegration {
  const config = asRecord(publicValue)
  const secret = asRecord(credentialValue)
  const enabled = config.enabled === true
  const phoneNumberId = optionalString(config.phoneNumberId)

  return {
    enabled,
    mode: includes(MODES, config.mode) ? config.mode : 'legacy',
    connectionStatus: includes(CONNECTION_STATUSES, config.connectionStatus)
      ? config.connectionStatus
      : enabled && phoneNumberId
        ? 'connected'
        : 'disconnected',
    wabaId: optionalString(config.wabaId),
    phoneNumberId,
    tokenSecretRef: optionalString(secret.tokenSecretRef),
    tokenExpiresAt: integrationDate(config.tokenExpiresAt),
    subscribedAt: integrationDate(config.subscribedAt),
    permissions: stringArray(config.permissions),
    lastValidatedAt: integrationDate(config.lastValidatedAt),
    updatedAt: integrationDate(config.updatedAt),
  }
}

export function resolveWhatsAppCredentialSource(
  integration: WhatsAppIntegration,
  environment: WhatsAppCredentialEnvironment = process.env,
): WhatsAppCredentialSource {
  if (integration.mode === 'legacy') {
    const accessToken = optionalString(environment.META_ACCESS_TOKEN)
    const appSecret = optionalString(environment.META_APP_SECRET)

    return {
      kind: 'legacy_global',
      credentials: accessToken && appSecret
        ? { accessToken, appSecret }
        : null,
    }
  }

  return integration.tokenSecretRef
    ? {
        kind: 'secret_reference',
        tokenSecretRef: integration.tokenSecretRef,
      }
    : { kind: 'missing_secret_reference' }
}

/**
 * Resolves tenant configuration and its opaque credential reference on the
 * server. Raw credentials are resolved separately and never joined into a
 * client-facing document.
 */
export async function resolveWhatsAppServerConfiguration(
  companyId: string,
  options: {
    store?: WhatsAppIntegrationStore
    environment?: WhatsAppCredentialEnvironment
  } = {},
): Promise<WhatsAppServerConfiguration> {
  assertCompanyId(companyId)
  const store = options.store ?? firestoreWhatsAppIntegrationStore()
  const [company, credentialDocument] = await Promise.all([
    store.getCompany(companyId),
    store.getCredentialDocument(companyId),
  ])

  if (!company) throw new Error('Company not found')

  const publicConfig = asRecord(asRecord(company.integrations).whatsapp)
  const credentialConfig = asRecord(asRecord(credentialDocument).whatsapp)
  const integration = normalizeWhatsAppIntegration(
    publicConfig,
    credentialConfig,
  )

  return {
    companyId,
    integration,
    credentialSource: resolveWhatsAppCredentialSource(
      integration,
      options.environment,
    ),
  }
}

export function serializeWhatsAppDashboardView(
  publicValue: unknown,
): WhatsAppDashboardView {
  // Do not join or inspect integrationSecrets when producing a client view.
  const integration = normalizeWhatsAppIntegration(publicValue)

  return {
    enabled: integration.enabled,
    configured: Boolean(integration.phoneNumberId),
    mode: integration.mode,
    connectionStatus: integration.connectionStatus,
    wabaIdMasked: maskIdentifier(integration.wabaId),
    phoneNumberIdMasked: maskIdentifier(integration.phoneNumberId),
    tokenExpiresAt: serializeDate(integration.tokenExpiresAt),
    subscribedAt: serializeDate(integration.subscribedAt),
    lastValidatedAt: serializeDate(integration.lastValidatedAt),
    updatedAt: serializeDate(integration.updatedAt),
  }
}

function firestoreWhatsAppIntegrationStore(): WhatsAppIntegrationStore {
  const db = admin.firestore()

  return {
    async getCompany(companyId) {
      const snapshot = await db.collection('companies').doc(companyId).get()
      return snapshot.exists
        ? snapshot.data() as Record<string, unknown>
        : null
    },
    async getCredentialDocument(companyId) {
      const snapshot = await db.collection('integrationSecrets').doc(companyId).get()
      return snapshot.exists
        ? snapshot.data() as Record<string, unknown>
        : null
    },
  }
}

function assertCompanyId(companyId: string): void {
  if (
    typeof companyId !== 'string' ||
    !companyId ||
    companyId.trim() !== companyId ||
    companyId.length > 128 ||
    companyId.includes('/')
  ) {
    throw new Error('Invalid companyId')
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? value as Record<string, unknown>
    : {}
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim()
    ? value.trim()
    : null
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value.map(optionalString).filter(
    (entry): entry is string => Boolean(entry),
  )))
}

function integrationDate(value: unknown): WhatsAppIntegrationDate {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' || value instanceof Date) return value
  if (typeof value === 'object') {
    return value as FirebaseFirestore.Timestamp | FirebaseFirestore.FieldValue
  }
  return null
}

function includes<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.includes(value as T)
}

function maskIdentifier(value: string | null): string | null {
  if (!value) return null
  if (value.length <= 4) return '•'.repeat(value.length)
  return `${'•'.repeat(Math.min(8, value.length - 4))}${value.slice(-4)}`
}

function serializeDate(value: WhatsAppIntegrationDate): string | null {
  if (!value) return null
  if (typeof value === 'string') {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }

  const timestamp = value as { toDate?: () => Date }
  if (typeof timestamp.toDate !== 'function') return null
  const parsed = timestamp.toDate()
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}
