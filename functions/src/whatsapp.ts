import axios from 'axios'
import * as admin from 'firebase-admin'
import { getIntegrationSecrets } from './integrationSecrets'

const db = admin.firestore()

export async function sendWhatsAppMessage(companyId: string, to: string, message: string) {
  const companyDoc = await db.collection('companies').doc(companyId).get()
  if (!companyDoc.exists) throw new Error('Empresa no encontrada')

  const company = companyDoc.data() as any
  const whatsappConfig = company.integrations?.whatsapp
  const secrets = await getIntegrationSecrets(companyId)
  if (!whatsappConfig?.enabled || !secrets.whatsappAccessToken || !whatsappConfig?.phoneNumberId) {
    throw new Error('Integración de WhatsApp no está configurada')
  }

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body: message }
  }

  const response = await axios.post(
    `https://graph.facebook.com/v17.0/${whatsappConfig.phoneNumberId}/messages`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${secrets.whatsappAccessToken}`,
        'Content-Type': 'application/json'
      }
    }
  )

  await db.collection('companies').doc(companyId).collection('whatsappThreads').doc(to).set(
    {
      threadId: to,
      lastMessage: message,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      direction: 'outbound'
    },
    { merge: true }
  )

  return response.data
}

export async function recordIncomingWhatsAppMessage(companyId: string, threadId: string, message: any) {
  await db.collection('companies').doc(companyId).collection('whatsappThreads').doc(threadId).set(
    {
      threadId,
      lastMessage: message,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      direction: 'inbound'
    },
    { merge: true }
  )
}
