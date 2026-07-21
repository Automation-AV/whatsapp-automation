import { getCallerContext, sendHttpError } from './auth'
import { createLead, getClient, listLeads, updateLead } from './crm'
import { regionalFunctions } from './firebaseRuntime'

const CRM_ROLES = ['owner', 'admin', 'manager', 'agent'] as const

export const createLeadFunction = regionalFunctions.https.onRequest(async (req, res) => {
  try {
    const caller = await getCallerContext(req, CRM_ROLES)
    if (!req.body?.lead) return void res.status(400).json({ error: 'lead is required' })
    res.status(200).json(await createLead(caller.companyId, req.body.lead))
  } catch (error) { sendHttpError(res, error, 'createLead') }
})

export const updateLeadFunction = regionalFunctions.https.onRequest(async (req, res) => {
  try {
    const caller = await getCallerContext(req, CRM_ROLES)
    const { companyId: _ignored, leadId, ...data } = req.body ?? {}
    if (!leadId) return void res.status(400).json({ error: 'leadId is required' })
    res.status(200).json(await updateLead(caller.companyId, leadId, data))
  } catch (error) { sendHttpError(res, error, 'updateLead') }
})

export const getClientFunction = regionalFunctions.https.onRequest(async (req, res) => {
  try {
    const caller = await getCallerContext(req, CRM_ROLES)
    if (!req.body?.clientId) return void res.status(400).json({ error: 'clientId is required' })
    res.status(200).json(await getClient(caller.companyId, req.body.clientId))
  } catch (error) { sendHttpError(res, error, 'getClient') }
})

export const listLeadsFunction = regionalFunctions.https.onRequest(async (req, res) => {
  try {
    const caller = await getCallerContext(req, CRM_ROLES)
    res.status(200).json(await listLeads(caller.companyId))
  } catch (error) { sendHttpError(res, error, 'listLeads') }
})
