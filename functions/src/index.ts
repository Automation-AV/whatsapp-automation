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
import { recordIncomingWhatsAppMessage, recordWhatsAppStatus, sendWhatsAppMessage, sendWhatsAppTemplate } from './whatsapp'
import { handleMetaWebhook } from './metaWebhookHandler'

export { manageAgents } from './agentFunction'
export { manageConversations } from './conversationFunction'
export { createLeadFunction, updateLeadFunction, getClientFunction, listLeadsFunction } from './crmFunction'
export { onboardUser } from './onboarding'
export { updateSubscription } from './subscriptionFunction'
export { dashboardRuntime } from './dashboardFunction'
export {
  completeWhatsAppEmbeddedSignup,
  startWhatsAppEmbeddedSignup,
} from './embeddedSignupFunction'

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

export const whatsappWebhook = regionalFunctionsWithMetaSecrets.https.onRequest((req, res) => handleMetaWebhook(req, res, {
  verifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN,
  appSecret: process.env.META_APP_SECRET,
  resolveTenant: getCompanyByWhatsappPhoneId,
  processMessage: (phoneNumberId, message) => processPilotMessage(phoneNumberId, message, {
    resolveTenant: getCompanyByWhatsappPhoneId,
    claimMessage: claimWebhookMessage,
    persistInbound: recordIncomingWhatsAppMessage,
    getFlags: getPilotFlags,
    sendReply: sendWhatsAppMessage,
    log: (event, metadata) => functions.logger.info(event, metadata)
  }),
  claimStatus: claimWebhookMessage,
  recordStatus: recordWhatsAppStatus,
  log: (severity, event, metadata) => functions.logger[severity](event, metadata)
}))

const TOOL_ROLES: Record<string, readonly Role[]> = {
  create_calendar_event: ['owner', 'admin', 'manager'], cancel_calendar_event: ['owner', 'admin', 'manager'],
  send_whatsapp_message: ['owner', 'admin', 'manager'], send_whatsapp_template: ['owner', 'admin', 'manager'], create_lead: ['owner', 'admin', 'manager', 'agent'],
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
      case 'send_whatsapp_template': data = await sendWhatsAppTemplate(caller.companyId, args.to, args.templateName, args.languageCode, args.components, req.body?.correlationId ?? 'tool-call'); break
      case 'create_lead': data = await createLead(caller.companyId, args); break
      case 'update_lead': data = await updateLead(caller.companyId, args.leadId, args); break
      case 'get_client': data = await getClient(caller.companyId, args.clientId); break
      case 'update_subscription': data = await updateCompanySubscription(caller.companyId, args.planId); break
    }
    await saveAuditLog(caller.companyId, { type: 'tool_call', tool: functionName, actorUid: caller.uid })
    res.json({ status: 'ok', data })
  } catch (error) { sendHttpError(res, error, 'openaiToolCall') }
})
