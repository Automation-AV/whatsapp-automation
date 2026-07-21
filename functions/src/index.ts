import * as admin from 'firebase-admin'
if (admin.apps.length === 0) admin.initializeApp()

import * as functions from 'firebase-functions'
import { getCallerContext, type Role, sendHttpError } from './auth'
import { getCompanyByWhatsappPhoneId, claimWebhookMessage, saveAuditLog } from './companyHelpers'
import { createLead, getClient, updateLead } from './crm'
import { createGoogleCalendarEvent, cancelGoogleCalendarEvent } from './googleCalendar'
import { regionalFunctions, regionalFunctionsWithMetaSecrets } from './firebaseRuntime'
import { getPilotFlags } from './pilot'
import { processPilotMessage } from './pilotMessageProcessor'
import { buildReadinessResponse } from './readiness'
import { updateCompanySubscription } from './subscriptionService'
import { recordIncomingWhatsAppMessage, recordWhatsAppStatus, sendWhatsAppMessage } from './whatsapp'
import { isValidMetaSignature, verifyMetaChallenge } from './webhookSecurity'

export { manageAgents } from './agentFunction'
export { createLeadFunction, updateLeadFunction, getClientFunction, listLeadsFunction } from './crmFunction'
export { onboardUser } from './onboarding'
export { updateSubscription } from './subscriptionFunction'

export const healthcheck = regionalFunctions.https.onRequest((_req, res) => {
  res.status(200).json({ status: 'alive', firebaseInitialized: admin.apps.length > 0 })
})

export const readiness = regionalFunctionsWithMetaSecrets.https.onRequest(async (req, res) => {
  try {
    const caller = await getCallerContext(req, ['owner', 'admin', 'manager', 'agent'])
    const db = admin.firestore()
    const [companySnapshot, flags] = await Promise.all([
      db.collection('companies').doc(caller.companyId).get(),
      getPilotFlags(caller.companyId)
    ])
    const company = companySnapshot.data() ?? {}
    const whatsapp = (company as any).integrations?.whatsapp
    const response = buildReadinessResponse({
      firebaseInitialized: admin.apps.length > 0,
      nonSecretConfigurationPresent: Boolean(process.env.APP_ENV && process.env.META_APP_ID && process.env.WHATSAPP_BUSINESS_ACCOUNT_ID),
      whatsappIntegrationConfigured: Boolean(whatsapp?.enabled && whatsapp?.phoneNumberId),
      serverSecretsConfigured: Boolean(process.env.META_ACCESS_TOKEN && process.env.META_APP_SECRET && process.env.META_WEBHOOK_VERIFY_TOKEN),
      flags
    })
    res.status(response.status === 'ready' ? 200 : 503).json(response)
  } catch (error) { sendHttpError(res, error, 'readiness') }
})

export const whatsappWebhook = regionalFunctionsWithMetaSecrets.https.onRequest(async (req, res) => {
  if (req.method === 'GET') {
    const challenge = verifyMetaChallenge(req.query, process.env.META_WEBHOOK_VERIFY_TOKEN)
    return challenge === null ? void res.status(403).send('Verification failed') : void res.status(200).send(challenge)
  }
  if (req.method !== 'POST') return void res.status(405).send('Method not allowed')
  if (!isValidMetaSignature(req.rawBody, req.headers['x-hub-signature-256'], process.env.META_APP_SECRET)) {
    functions.logger.warn('whatsapp_signature_rejected', { requestId: req.headers['x-request-id'] ?? null })
    return void res.status(401).send('Invalid signature')
  }

  try {
    functions.logger.info('whatsapp_webhook_received', { entryCount: Array.isArray(req.body?.entry) ? req.body.entry.length : 0 })
    const updates = (req.body?.entry ?? []).flatMap((entry: any) => entry.changes || [])
    for (const change of updates) {
      const phoneNumberId = change.value?.metadata?.phone_number_id
      for (const message of change.value?.messages ?? []) {
        if (!message?.id || !message?.from) continue
        await processPilotMessage(phoneNumberId, message, {
          resolveTenant: getCompanyByWhatsappPhoneId,
          claimMessage: claimWebhookMessage,
          persistInbound: recordIncomingWhatsAppMessage,
          getFlags: getPilotFlags,
          sendReply: sendWhatsAppMessage,
          log: (event, metadata) => functions.logger.info(event, metadata)
        })
      }
      if (change.value?.statuses?.length) {
        const company = await getCompanyByWhatsappPhoneId(phoneNumberId)
        if (company) for (const status of change.value.statuses) await recordWhatsAppStatus(company.companyId, status.recipient_id, status)
      }
    }
    res.status(200).send('EVENT_RECEIVED')
  } catch (error) {
    functions.logger.error('whatsapp_webhook_processing_failed', { code: 'WEBHOOK_PROCESSING_FAILED' })
    res.status(500).send('Webhook processing failed')
  }
})

const TOOL_ROLES: Record<string, readonly Role[]> = {
  create_calendar_event: ['owner', 'admin', 'manager'], cancel_calendar_event: ['owner', 'admin', 'manager'],
  send_whatsapp_message: ['owner', 'admin', 'manager'], create_lead: ['owner', 'admin', 'manager', 'agent'],
  update_lead: ['owner', 'admin', 'manager', 'agent'], get_client: ['owner', 'admin', 'manager', 'agent'], update_subscription: ['owner', 'admin']
}

export const openaiToolCall = regionalFunctionsWithMetaSecrets.https.onRequest(async (req, res) => {
  try {
    const functionName = req.body?.function_call?.name
    const allowedRoles = TOOL_ROLES[functionName]
    if (!allowedRoles) return void res.status(400).json({ error: 'Unknown tool function' })
    const caller = await getCallerContext(req, allowedRoles)
    const args = req.body?.arguments ?? {}
    let data: unknown
    switch (functionName) {
      case 'create_calendar_event': data = await createGoogleCalendarEvent(caller.companyId, args); break
      case 'cancel_calendar_event': data = await cancelGoogleCalendarEvent(caller.companyId, args.eventId); break
      case 'send_whatsapp_message': data = await sendWhatsAppMessage(caller.companyId, args.to, args.message, req.body?.correlationId ?? 'tool-call'); break
      case 'create_lead': data = await createLead(caller.companyId, args); break
      case 'update_lead': data = await updateLead(caller.companyId, args.leadId, args); break
      case 'get_client': data = await getClient(caller.companyId, args.clientId); break
      case 'update_subscription': data = await updateCompanySubscription(caller.companyId, args.planId); break
    }
    await saveAuditLog(caller.companyId, { type: 'tool_call', tool: functionName, actorUid: caller.uid })
    res.json({ status: 'ok', data })
  } catch (error) { sendHttpError(res, error, 'openaiToolCall') }
})
