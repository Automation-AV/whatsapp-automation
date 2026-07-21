export interface Company {
  name: string
  vertical: 'constructoras' | 'reformas' | 'inmobiliarias' | 'hoteles_rurales' | 'ciberseguridad'
  plan: 'free' | 'starter' | 'pro' | 'enterprise'
  settings: {
    timezone: string
    currency: string
  }
  integrations: {
    whatsapp?: {
      phoneNumberId: string
      enabled: boolean
    }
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

export interface Lead {
  companyId: string
  name: string
  email?: string
  phone?: string
  status: 'new' | 'contacted' | 'qualified' | 'won' | 'lost'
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
