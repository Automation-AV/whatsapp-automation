import {
  resolveWhatsAppServerConfiguration,
  type WhatsAppIntegrationStore,
} from './whatsappIntegration'

interface IntegrationSecrets {
  whatsappAccessToken?: string
  whatsappAppSecret?: string
  googleCalendarAccessToken?: string
}

/**
 * Backwards-compatible server-only facade. The company is now resolved before
 * exposing the legacy environment fallback; non-legacy tenants receive no
 * WhatsApp token until Secret Manager support is implemented.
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
