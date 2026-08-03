import {
  resolveWhatsAppServerConfiguration,
  type WhatsAppCredentialEnvironment,
  type WhatsAppIntegrationStore,
  type WhatsAppServerConfiguration,
} from './whatsappIntegration'
import { getWhatsAppSecretManagerAdapter } from './secretManager'

interface IntegrationSecrets {
  whatsappAccessToken?: string
  whatsappAppSecret?: string
  googleCalendarAccessToken?: string
}

export interface WhatsAppAccessTokenResolver {
  resolveAccessToken(
    companyId: string,
    tokenSecretRef: string,
  ): Promise<string>
}

export interface WhatsAppMetaCredentials {
  accessToken: string
  appSecret: string
}

/**
 * Resolves Meta credentials only on the server. Legacy keeps its existing
 * environment fallback. Cloud API and Coexistence always require the tenant's
 * Secret Manager reference and never fall back to META_ACCESS_TOKEN.
 */
export async function resolveWhatsAppMetaCredentials(
  configuration: WhatsAppServerConfiguration,
  options: {
    tokenResolver?: WhatsAppAccessTokenResolver
    environment?: WhatsAppCredentialEnvironment
  } = {},
): Promise<WhatsAppMetaCredentials | null> {
  if (configuration.credentialSource.kind === 'legacy_global') {
    return configuration.credentialSource.credentials
  }

  if (configuration.credentialSource.kind === 'missing_secret_reference') {
    throw new Error('WhatsApp integration is not configured')
  }

  const appSecret = optionalEnvironmentValue(
    (options.environment ?? process.env).META_APP_SECRET,
  )
  if (!appSecret) throw new Error('WhatsApp integration is not configured')

  const tokenResolver = options.tokenResolver
    ?? getWhatsAppSecretManagerAdapter()
  let accessToken: string
  try {
    accessToken = await tokenResolver.resolveAccessToken(
      configuration.companyId,
      configuration.credentialSource.tokenSecretRef,
    )
  } catch {
    throw new Error('WhatsApp credential resolution failed')
  }

  if (!optionalEnvironmentValue(accessToken)) {
    throw new Error('WhatsApp credential resolution failed')
  }

  return { accessToken, appSecret }
}

/**
 * Backwards-compatible server-only facade. The company is now resolved before
 * exposing the legacy environment fallback. Non-legacy credentials are
 * intentionally available only through resolveWhatsAppMetaCredentials.
 */
export async function getIntegrationSecrets(
  companyId: string,
  store?: WhatsAppIntegrationStore,
): Promise<IntegrationSecrets> {
  const resolved = await resolveWhatsAppServerConfiguration(companyId, { store })
  const legacyCredentials = resolved.credentialSource.kind === 'legacy_global'
    ? resolved.credentialSource.credentials
    : null

  return {
    whatsappAccessToken: legacyCredentials?.accessToken,
    whatsappAppSecret: legacyCredentials?.appSecret,
    googleCalendarAccessToken: process.env.GOOGLE_CALENDAR_ACCESS_TOKEN
  }
}

function optionalEnvironmentValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}
