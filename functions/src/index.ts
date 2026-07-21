import * as admin from 'firebase-admin'
if (admin.apps.length === 0) admin.initializeApp()

import * as functions from 'firebase-functions'
import { getCallerContext, type Role, sendHttpError } from './auth'
import { createLead, getClient, updateLead } from './crm'
import { createGoogleCalendarEvent, cancelGoogleCalendarEvent } from './googleCalendar'
import { getCompanyByWhatsappPhoneId, saveAuditLog } from './companyHelpers'
import { updateCompanySubscription } from './subscriptionService'
import { recordIncomingWhatsAppMessage, sendWhatsAppMessage } from './whatsapp'
import { isValidMetaSignature, processMessageOnce, verifyMetaChallenge } from './webhookSecurity'

export { manageAgents } from './agentFunction'
export { createLeadFunction, updateLeadFunction, getClientFunction, listLeadsFunction } from './crmFunction'
export { onboardUser } from './onboarding'
export { updateSubscription } from './subscriptionFunction'

export const healthcheck = functions.https.onRequest((_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: Date.now() })
})

export const whatsappWebhook = functions.https.onRequest(async (req, res) => {
  if (req.method === 'GET') {
    const challenge = verifyMetaChallenge(req.query, process.env.META_WEBHOOK_VERIFY_TOKEN)
    return challenge === null ? void res.status(403).send('Verification failed') : void res.status(200).send(challenge)
  }
  if (req.method !== 'POST') return void res.status(405).send('Method not allowed')
  if (!isValidMetaSignature(req.rawBody, req.headers['x-hub-signature-256'], process.env.META_APP_SECRET)) {
    return void res.status(401).send('Invalid signature')
  }

  try {
    const updates = (req.body?.entry ?? []).flatMap((entry: any) => entry.changes || [])
    for (const change of updates) {
      const company = await getCompanyByWhatsappPhoneId(change.value.metadata?.phone_number_id)
      if (!company) continue
      for (const message of change.value.messages ?? []) {
        if (!message.id) continue
        await processMessageOnce(message.id, async (messageId) => {
          const marker = admin.firestore().collection('webhookMessages').doc(messageId)
          return admin.firestore().runTransaction(async (transaction) => {
            if ((await transaction.get(marker)).exists) return false
            transaction.create(marker, { companyId: company.companyId, receivedAt: admin.firestore.FieldValue.serverTimestamp() })
            return true
          })
        }, async () => {
          await recordIncomingWhatsAppMessage(company.companyId, message.from, message)
          await saveAuditLog(company.companyId, { type: 'whatsapp_incoming', messageId: message.id, threadId: message.from })
        })
      }
    }
    res.status(200).send('EVENT_RECEIVED')
  } catch (error) {
    console.error('whatsappWebhook failed', error)
    res.status(500).send('Webhook processing failed')
  }
})

const TOOL_ROLES: Record<string, readonly Role[]> = {
  create_calendar_event: ['owner', 'admin', 'manager'],
  cancel_calendar_event: ['owner', 'admin', 'manager'],
  send_whatsapp_message: ['owner', 'admin', 'manager'],
  create_lead: ['owner', 'admin', 'manager', 'agent'],
  update_lead: ['owner', 'admin', 'manager', 'agent'],
  get_client: ['owner', 'admin', 'manager', 'agent'],
  update_subscription: ['owner', 'admin']
}

export const openaiToolCall = functions.https.onRequest(async (req, res) => {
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
      case 'send_whatsapp_message': data = await sendWhatsAppMessage(caller.companyId, args.to, args.message); break
      case 'create_lead': data = await createLead(caller.companyId, args); break
      case 'update_lead': data = await updateLead(caller.companyId, args.leadId, args); break
      case 'get_client': data = await getClient(caller.companyId, args.clientId); break
      case 'update_subscription': data = await updateCompanySubscription(caller.companyId, args.planId); break
    }
    await saveAuditLog(caller.companyId, { type: 'tool_call', tool: functionName, actorUid: caller.uid })
    res.json({ status: 'ok', data })
  } catch (error) { sendHttpError(res, error, 'openaiToolCall') }
})
