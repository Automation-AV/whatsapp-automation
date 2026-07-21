import * as admin from 'firebase-admin'

const db = admin.firestore()

export async function createLead(companyId: string, lead: any) {
  const leadRef = db.collection('companies').doc(companyId).collection('leads').doc()
  const newLead = {
    name: lead.name || '',
    email: lead.email || '',
    phone: lead.phone || '',
    status: lead.status || 'new',
    source: lead.source || 'manual',
    ownerId: lead.ownerId || null,
    metadata: lead.metadata || {},
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }
  await leadRef.set(newLead)
  return { id: leadRef.id, ...newLead }
}

export async function updateLead(companyId: string, leadId: string, data: any) {
  const leadDoc = db.collection('companies').doc(companyId).collection('leads').doc(leadId)
  await leadDoc.update({
    ...data,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  })
  return { id: leadId }
}

export async function getClient(companyId: string, clientId: string) {
  const clientDoc = await db.collection('companies').doc(companyId).collection('clients').doc(clientId).get()
  if (!clientDoc.exists) {
    throw new Error('Client not found')
  }
  return { id: clientDoc.id, ...clientDoc.data() }
}

export async function listLeads(companyId: string) {
  const leadsSnapshot = await db.collection('companies').doc(companyId).collection('leads').orderBy('createdAt', 'desc').limit(50).get()
  return leadsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
}
