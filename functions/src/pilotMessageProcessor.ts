import { canSendDeterministicReply, type PilotFlags } from './pilot'
import { normalizeMetaMessage } from './metaMessage'

export interface IncomingTextMessage {
  id: string
  from: string
  type: string
  text?: { body?: string }
  timestamp?: string
}

interface PilotMessageDependencies {
  resolveTenant(phoneNumberId: string): Promise<{ companyId: string } | null>
  claimMessage(companyId: string, messageId: string): Promise<boolean>
  persistInbound(companyId: string, phoneNumberId: string, message: IncomingTextMessage, sanitizedText: string): Promise<void>
  getFlags(companyId: string): Promise<PilotFlags>
  sendReply(companyId: string, to: string, text: string, correlationId: string): Promise<void>
  log(event: string, metadata: Record<string, unknown>): void
}

export type PilotProcessResult = 'unknown-tenant' | 'duplicate' | 'recorded' | 'replied'

export async function processPilotMessage(phoneNumberId: string, message: IncomingTextMessage, dependencies: PilotMessageDependencies): Promise<PilotProcessResult> {
  const tenant = await dependencies.resolveTenant(phoneNumberId)
  if (!tenant) {
    dependencies.log('whatsapp_tenant_not_found', { phoneNumberId, messageId: message.id })
    return 'unknown-tenant'
  }
  dependencies.log('whatsapp_tenant_resolved', { companyId: tenant.companyId, messageId: message.id })
  const normalized = normalizeMetaMessage(message)
  await dependencies.persistInbound(tenant.companyId, phoneNumberId, message, normalized.text)
  dependencies.log('whatsapp_inbound_persisted', { companyId: tenant.companyId, messageId: message.id })
  if (!(await dependencies.claimMessage(tenant.companyId, message.id))) {
    dependencies.log('whatsapp_duplicate_message', { companyId: tenant.companyId, messageId: message.id })
    return 'duplicate'
  }
  const flags = await dependencies.getFlags(tenant.companyId)
  if (!canSendDeterministicReply(flags)) {
    dependencies.log('whatsapp_automatic_reply_skipped', { companyId: tenant.companyId, messageId: message.id, pilotEnabled: flags.pilotEnabled })
    return 'recorded'
  }

  await dependencies.sendReply(tenant.companyId, message.from, 'Gracias por tu mensaje. Hemos recibido tu solicitud y te responderemos lo antes posible.', message.id)
  return 'replied'
}
