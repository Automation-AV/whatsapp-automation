import { getCallerContext, sendHttpError } from './auth'
import {
  createLead,
  getClient,
  listLeads,
  updateLead,
} from './crm'
import {
  handleCors,
  regionalFunctions,
} from './firebaseRuntime'

const CRM_ROLES = [
  'owner',
  'admin',
  'manager',
  'agent',
] as const

export const createLeadFunction =
  regionalFunctions.https.onRequest(
    async (req, res) => {
      if (handleCors(req, res)) return

      try {
        const caller = await getCallerContext(
          req,
          CRM_ROLES,
        )

        if (!req.body?.lead) {
          res.status(400).json({
            error: 'lead is required',
          })
          return
        }

        res.status(200).json(
          await createLead(
            caller.companyId,
            req.body.lead,
          ),
        )
      } catch (error) {
        sendHttpError(res, error, 'createLead')
      }
    },
  )

export const updateLeadFunction =
  regionalFunctions.https.onRequest(
    async (req, res) => {
      if (handleCors(req, res)) return

      try {
        const caller = await getCallerContext(
          req,
          CRM_ROLES,
        )

        const {
          companyId: _ignored,
          leadId,
          ...data
        } = req.body ?? {}

        if (typeof leadId !== 'string' || !leadId || leadId.includes('/')) {
          res.status(400).json({
            error: 'A valid leadId is required',
          })
          return
        }

        res.status(200).json(
          await updateLead(
            caller.companyId,
            leadId,
            data,
          ),
        )
      } catch (error) {
        sendHttpError(res, error, 'updateLead')
      }
    },
  )

export const getClientFunction =
  regionalFunctions.https.onRequest(
    async (req, res) => {
      if (handleCors(req, res)) return

      try {
        const caller = await getCallerContext(
          req,
          CRM_ROLES,
        )

        if (!req.body?.clientId) {
          res.status(400).json({
            error: 'clientId is required',
          })
          return
        }

        res.status(200).json(
          await getClient(
            caller.companyId,
            req.body.clientId,
          ),
        )
      } catch (error) {
        sendHttpError(res, error, 'getClient')
      }
    },
  )

export const listLeadsFunction =
  regionalFunctions.https.onRequest(
    async (req, res) => {
      if (handleCors(req, res)) return

      try {
        const caller = await getCallerContext(
          req,
          CRM_ROLES,
        )

        res.status(200).json(
          await listLeads(caller.companyId),
        )
      } catch (error) {
        sendHttpError(res, error, 'listLeads')
      }
    },
  )
