import * as admin from 'firebase-admin'
import * as functions from 'firebase-functions'
import { getIntegrationSecrets } from './integrationSecrets'
import { canSendOutbound, getPilotFlags, safeProviderFailure, sanitizeText } from './pilot'
import { postWhatsAppText, WhatsAppProviderError } from './whatsappProvider'
import { normalizeMetaMessage } from './metaMessage'
import { metaMetric } from './metrics'

const db = admin.firestore()

export async function sendWhatsAppMessage(companyId: string, to: string, message: string, correlationId = 'manual') {
  const startedAt = Date.now()
  const companyDoc = await db.collection('companies').doc(companyId).get()
  if (!companyDoc.exists) throw new Error('Company not found')
  const company = companyDoc.data() as any
  const flags = await getPilotFlags(companyId)
  if (!canSendOutbound(flags)) throw new Error('Pilot outbound messaging is disabled')
  const secrets = await getIntegrationSecrets(companyId)
  const config = company.integrations?.whatsapp
  if (!config?.enabled || !secrets.whatsappAccessToken || !secrets.whatsappAppSecret || !config?.phoneNumberId) throw new Error('WhatsApp integration is not configured')

  functionsLog('whatsapp_outbound_attempt', { companyId, correlationId })
  try {
    const response = await postWhatsAppText(config.phoneNumberId, {
      accessToken: secrets.whatsappAccessToken,
      appSecret: secrets.whatsappAppSecret
    }, to, message)
    const providerMessageId = response?.messages?.[0]?.id ?? null
    await persistOutboundMessage(companyId, config.phoneNumberId, to, providerMessageId, message, correlationId)
    functionsLog('whatsapp_outbound_success', { companyId, correlationId, providerMessageId })
    functionsLog('meta_metric', metaMetric('meta_messages_sent', { companyId, messageType: 'text', outcome: 'accepted', durationMs: Date.now() - startedAt }))
    return response
  } catch (error) {
    const failure = error instanceof WhatsAppProviderError ? error.failure : safeProviderFailure(error)
    functionsLog('whatsapp_outbound_failure', { companyId, correlationId, ...failure }, 'error')
    functionsLog('meta_metric', metaMetric('meta_message_errors', { companyId, messageType: 'text', outcome: failure.code, durationMs: Date.now() - startedAt }), 'error')
    throw new Error(`WhatsApp provider request failed (${failure.code})`)
  }
}

export async function sendWhatsAppTemplate(companyId: string, to: string, templateName: string, languageCode: string, components: unknown[] = [], correlationId = 'template') {
  const startedAt = Date.now()
  const companyDoc = await db.collection('companies').doc(companyId).get()
  if (!companyDoc.exists) throw new Error('Company not found')
  const company = companyDoc.data() as any
  const flags = await getPilotFlags(companyId)
  if (!canSendOutbound(flags)) throw new Error('Pilot outbound messaging is disabled')
  const secrets = await getIntegrationSecrets(companyId)
  const config = company.integrations?.whatsapp
  if (!config?.enabled || !secrets.whatsappAccessToken || !secrets.whatsappAppSecret || !config?.phoneNumberId) throw new Error('WhatsApp integration is not configured')
  const { postWhatsAppTemplate } = await import('./whatsappProvider')
  functionsLog('whatsapp_outbound_attempt', { companyId, correlationId, messageType: 'template' })
  try {
    const response = await postWhatsAppTemplate(config.phoneNumberId, {
      accessToken: secrets.whatsappAccessToken,
      appSecret: secrets.whatsappAppSecret
    }, to, templateName, languageCode, components)
    functionsLog('whatsapp_outbound_success', { companyId, correlationId, messageType: 'template', providerMessageId: response?.messages?.[0]?.id ?? null })
    functionsLog('meta_metric', metaMetric('meta_messages_sent', { companyId, messageType: 'template', outcome: 'accepted', durationMs: Date.now() - startedAt }))
    return response
  } catch (error) {
    const failure = error instanceof WhatsAppProviderError ? error.failure : safeProviderFailure(error)
    functionsLog('whatsapp_outbound_failure', { companyId, correlationId, messageType: 'template', ...failure }, 'error')
    functionsLog('meta_metric', metaMetric('meta_message_errors', { companyId, messageType: 'template', outcome: failure.code, durationMs: Date.now() - startedAt }), 'error')
    throw new Error(`WhatsApp provider request failed (${failure.code})`)
  }
}

export async function recordIncomingWhatsAppMessage(companyId: string, phoneNumberId: string, message: any, text = sanitizeText(message?.text?.body)) {
  const normalized = normalizeMetaMessage(message)
  const thread = db.collection('companies').doc(companyId).collection('whatsappThreads').doc(message.from)
  const messageRef = thread.collection('messages').doc(message.id)
  const data = {
    companyId,
    phoneNumberId,
    externalContactId: message.from,
    providerMessageId: message.id,
    direction: 'inbound',
    messageType: normalized.type,
    text,
    content: normalized.content,
    providerTimestamp: message.timestamp ?? null,
    status: 'received',
    processingState: 'recorded',
    failureReason: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    audit: { source: 'meta-webhook' }
  }
  await db.runTransaction(async (transaction) => {
    transaction.set(messageRef, data, { merge: true })
    transaction.set(thread, { threadId: message.from, lastText: text, lastDirection: 'inbound', lastUpdated: admin.firestore.FieldValue.serverTimestamp() }, { merge: true })
  })
}

export async function recordWhatsAppStatus(companyId: string, contactId: string, status: any) {
  if (!status?.id || !contactId) return
  await db.collection('companies').doc(companyId).collection('whatsappThreads').doc(contactId).collection('messages').doc(status.id).set({
    status: sanitizeText(status.status, 40),
    statusUpdatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true })
}

async function persistOutboundMessage(companyId: string, phoneNumberId: string, to: string, providerMessageId: string | null, text: string, correlationId: string) {
  const id = providerMessageId ?? `local-${correlationId}`
  const thread = db.collection('companies').doc(companyId).collection('whatsappThreads').doc(to)
  await thread.collection('messages').doc(id).set({
    companyId, phoneNumberId, externalContactId: to, providerMessageId, direction: 'outbound', messageType: 'text',
    text: sanitizeText(text), status: providerMessageId ? 'accepted' : 'unknown', processingState: 'sent', failureReason: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(), audit: { source: 'controlled-pilot', correlationId }
  })
  await thread.set({ threadId: to, lastText: sanitizeText(text), lastDirection: 'outbound', lastUpdated: admin.firestore.FieldValue.serverTimestamp() }, { merge: true })
}

function functionsLog(event: string, metadata: object, severity: 'info' | 'error' = 'info') {
  functions.logger[severity](event, metadata)
}
