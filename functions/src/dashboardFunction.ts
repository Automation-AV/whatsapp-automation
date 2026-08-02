import * as admin from 'firebase-admin'
import { getCallerContext, sendHttpError } from './auth'
import {
  handleCors,
  regionalFunctions,
} from './firebaseRuntime'

const DASHBOARD_ROLES = [
  'owner',
  'admin',
  'manager',
  'agent',
] as const

interface CompanyData {
  name?: string
  plan?: string
  vertical?: string
  status?: string
  integrations?: {
    whatsapp?: {
      enabled?: boolean
      phoneNumberId?: string | null
    }
    calendar?: {
      enabled?: boolean
    }
  }
}

export const dashboardRuntime = regionalFunctions.https.onRequest(
  async (req, res) => {
    if (handleCors(req, res)) return

    if (req.method !== 'POST') {
      res.set('Allow', 'POST, OPTIONS')

      return void res.status(405).json({
        error: 'Method not allowed',
      })
    }

    try {
      const caller = await getCallerContext(
        req,
        DASHBOARD_ROLES,
      )

      const db = admin.firestore()

      const companyRef = db
        .collection('companies')
        .doc(caller.companyId)

      const [
        companySnapshot,
        agentsSnapshot,
        leadsSnapshot,
        conversationsSnapshot,
      ] = await Promise.all([
        companyRef.get(),
        companyRef
          .collection('agents')
          .select('enabled')
          .get(),
        companyRef
          .collection('leads')
          .select()
          .get(),
        companyRef
          .collection('whatsappThreads')
          .select()
          .get(),
      ])

      if (!companySnapshot.exists) {
        return void res.status(404).json({
          error: 'Company not found',
        })
      }

      const company =
        companySnapshot.data() as CompanyData

      const activeAgents =
        agentsSnapshot.docs.reduce(
          (total, document) =>
            document.get('enabled') === true
              ? total + 1
              : total,
          0,
        )

      return void res.status(200).json({
        company: {
          id: caller.companyId,
          name:
            company.name ??
            'Empresa sin nombre',
          plan:
            company.plan ??
            'starter',
          vertical:
            company.vertical ??
            null,
          status:
            company.status ??
            'active',
        },

        user: {
          uid: caller.uid,
          role: caller.role,
        },

        metrics: {
          agents: agentsSnapshot.size,
          activeAgents,
          leads: leadsSnapshot.size,
          conversations:
            conversationsSnapshot.size,
        },

        integrations: {
          whatsapp: {
            enabled:
              company.integrations?.whatsapp
                ?.enabled === true,

            configured: Boolean(
              company.integrations?.whatsapp
                ?.phoneNumberId,
            ),
          },

          calendar: {
            enabled:
              company.integrations?.calendar
                ?.enabled === true,
          },
        },
      })
    } catch (error) {
      sendHttpError(
        res,
        error,
        'dashboardRuntime',
      )
    }
  },
)
