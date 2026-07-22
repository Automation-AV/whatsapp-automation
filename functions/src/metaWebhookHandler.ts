import { createHash } from 'crypto'
import { isValidMetaSignature, verifyMetaChallenge } from './webhookSecurity'
import { metaMetric } from './metrics'

export interface MetaWebhookDependencies {
  verifyToken?: string
  appSecret?: string
  resolveTenant(phoneNumberId: string): Promise<{ companyId: string } | null>
  processMessage(phoneNumberId: string, message: any): Promise<string>
  claimStatus(companyId: string, idempotencyKey: string): Promise<boolean>
  recordStatus(companyId: string, contactId: string, status: any): Promise<void>
  log(severity: 'info' | 'warn' | 'error', event: string, metadata: object): void
}

export async function handleMetaWebhook(req: any, res: any, dependencies: MetaWebhookDependencies): Promise<void> {
  if (req.method === 'GET') {
    const challenge = verifyMetaChallenge(req.query, dependencies.verifyToken)
    challenge === null ? res.status(403).send('Verification failed') : res.status(200).send(challenge)
    return
  }
  if (req.method !== 'POST') {
    res.status(405).set('Allow', 'GET, POST').send('Method not allowed')
    return
  }
  if (!Buffer.isBuffer(req.rawBody) || !isValidMetaSignature(req.rawBody, req.headers?.['x-hub-signature-256'], dependencies.appSecret)) {
    dependencies.log('warn', 'whatsapp_signature_rejected', {})
    res.status(401).send('Invalid signature')
    return
  }

  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).send('Invalid payload')
      return
    }
    if (req.body.object !== 'whatsapp_business_account') {
      dependencies.log('info', 'whatsapp_event_ignored', { reason: 'unrelated_object' })
      res.status(200).send('EVENT_IGNORED')
      return
    }
    if (!Array.isArray(req.body.entry)) {
      res.status(400).send('Invalid payload')
      return
    }

    dependencies.log('info', 'whatsapp_webhook_received', { entryCount: req.body.entry.length })
    const updates = req.body.entry.flatMap((entry: any) => Array.isArray(entry?.changes) ? entry.changes : [])
    for (const change of updates) {
      const phoneNumberId = change?.value?.metadata?.phone_number_id
      const messages = Array.isArray(change?.value?.messages) ? change.value.messages : []
      for (const message of messages) {
        if (!message?.id || !message?.from) continue
        const startedAt = Date.now()
        dependencies.log('info', 'meta_metric', metaMetric('meta_messages_received', { messageType: message.type }))
        const result = await dependencies.processMessage(phoneNumberId, message)
        dependencies.log('info', 'meta_metric', metaMetric('meta_processing_latency_ms', {
          durationMs: Date.now() - startedAt, outcome: result, messageType: message.type
        }))
        if (result === 'replied') dependencies.log('info', 'meta_metric', metaMetric('meta_messages_sent', { outcome: 'deterministic_reply' }))
      }

      const statuses = Array.isArray(change?.value?.statuses) ? change.value.statuses : []
      if (statuses.length === 0) continue
      const company = await dependencies.resolveTenant(phoneNumberId)
      if (!company) continue
      for (const status of statuses) {
        if (!status?.id || !status?.recipient_id || !status?.status) continue
        const key = statusIdempotencyKey(status.id, status.status)
        if (!(await dependencies.claimStatus(company.companyId, key))) continue
        await dependencies.recordStatus(company.companyId, status.recipient_id, status)
        dependencies.log('info', 'meta_metric', metaMetric('meta_status_updates', { outcome: status.status }))
      }
    }
    res.status(200).send('EVENT_RECEIVED')
  } catch (_error) {
    dependencies.log('error', 'meta_metric', metaMetric('meta_message_errors', { outcome: 'processing_failed' }))
    dependencies.log('error', 'whatsapp_webhook_processing_failed', { code: 'WEBHOOK_PROCESSING_FAILED' })
    res.status(500).send('Webhook processing failed')
  }
}

export function statusIdempotencyKey(providerMessageId: string, status: string): string {
  return `status-${createHash('sha256').update(`${providerMessageId}:${status}`).digest('hex')}`
}
