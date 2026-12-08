export type WhatsAppIntegrationMode = 'legacy' | 'cloud_api' | 'coexistence'

export type WhatsAppConnectionStatus =
  | 'disconnected'
  | 'pending'
  | 'connected'
  | 'error'
  | 'expired'

export type WhatsAppIntegrationDate =
  | FirebaseFirestore.Timestamp
  | FirebaseFirestore.FieldValue
  | Date
  | string
  | null

/**
 * Client-readable WhatsApp configuration stored on companies/{companyId}.
 * Credential references deliberately do not belong in this document.
 */
export interface PublicWhatsAppIntegration {
  enabled: boolean
  mode: WhatsAppIntegrationMode
  connectionStatus: WhatsAppConnectionStatus
  wabaId: string | null
  phoneNumberId: string | null
  tokenExpiresAt: WhatsAppIntegrationDate
  subscribedAt: WhatsAppIntegrationDate
  permissions: string[]
  lastValidatedAt: WhatsAppIntegrationDate
  updatedAt: WhatsAppIntegrationDate
}

/** Full server-side view after joining the public config with integrationSecrets. */
export interface WhatsAppIntegration extends PublicWhatsAppIntegration {
  tokenSecretRef: string | null
}

export interface WhatsAppIntegrationSecretReference {
  tokenSecretRef: string | null
}

export interface Company {
  name: string
  vertical: 'constructoras' | 'reformas' | 'inmobiliarias' | 'hoteles_rurales' | 'ciberseguridad'
  plan: 'free' | 'starter' | 'pro' | 'enterprise'
  settings: {
    timezone: string
    currency: string
  }
  integrations: {
    whatsapp?: PublicWhatsAppIntegration
    googleCalendar?: {
      enabled: boolean
      calendarId?: string
    }
    gmail?: {
      enabled: boolean
      serviceAccountEmail?: string
    }
  }
}

export interface Agent {
  name: string
  type: 'recepcionista' | 'vendedor' | 'soporte' | 'administrativo' | 'inmobiliaria' | 'hotel' | 'ciberseguridad'
  description: string
  personality: string
  instructions: string
  enabled: boolean
  tools: string[]
  createdAt: FirebaseFirestore.FieldValue
  updatedAt: FirebaseFirestore.FieldValue
}

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost'] as const

export interface Lead {
  companyId: string
  name: string
  email?: string
  phone?: string
  status: (typeof LEAD_STATUSES)[number]
  source: 'whatsapp' | 'web' | 'calendar' | 'manual'
  ownerId?: string
  createdAt: FirebaseFirestore.FieldValue
  updatedAt: FirebaseFirestore.FieldValue
}

export interface ConversationMemory {
  threadId: string
  context: string[]
  lastUpdated: FirebaseFirestore.FieldValue
}
