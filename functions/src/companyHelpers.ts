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
  const query = await db.collection('companies').where('integrations.whatsapp.phoneNumberId', '==', phoneNumberId).limit(1).get()
  if (query.empty) {
    return null
  }
  return { companyId: query.docs[0].id, ...query.docs[0].data() }
}

export async function saveAuditLog(companyId: string, payload: any) {
  await db.collection('companies').doc(companyId).collection('auditLogs').add({
    ...payload,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  })
}
