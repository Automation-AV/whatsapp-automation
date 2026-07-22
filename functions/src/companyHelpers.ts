import * as admin from 'firebase-admin'

const db = admin.firestore()

export async function getCompany(companyId: string) {
  const companyDoc = await db.collection('companies').doc(companyId).get()
  if (!companyDoc.exists) {
    throw new Error('Company not found')
  }
  return companyDoc.data() as any
}

export async function getCompanyByWhatsappPhoneId(phoneNumberId: string) {
  if (!phoneNumberId) return null
  const query = await db.collection('companies').where('integrations.whatsapp.phoneNumberId', '==', phoneNumberId).limit(2).get()
  if (query.size !== 1) {
    return null
  }
  return { companyId: query.docs[0].id, ...query.docs[0].data() }
}

export async function claimWebhookMessage(companyId: string, messageId: string): Promise<boolean> {
  const marker = db.collection('webhookMessages').doc(messageId)
  return db.runTransaction(async (transaction) => {
    if ((await transaction.get(marker)).exists) return false
    transaction.create(marker, { companyId, receivedAt: admin.firestore.FieldValue.serverTimestamp() })
    return true
  })
}

export async function saveAuditLog(companyId: string, payload: any) {
  await db.collection('companies').doc(companyId).collection('auditLogs').add({
    ...payload,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  })
}
