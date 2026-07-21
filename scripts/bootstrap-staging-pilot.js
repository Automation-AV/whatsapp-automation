const admin = require('firebase-admin')

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

async function main() {
  if (process.env.APP_ENV !== 'staging') throw new Error('Bootstrap refused: APP_ENV must equal staging')
  const projectId = required('FIREBASE_PROJECT_ID')
  if (/prod/i.test(projectId)) throw new Error('Bootstrap refused: production-like project ID')
  const ownerUid = required('PILOT_OWNER_UID')
  const phoneNumberId = required('WHATSAPP_PHONE_NUMBER_ID')
  const accessToken = required('WHATSAPP_ACCESS_TOKEN')

  admin.initializeApp({ projectId })
  const db = admin.firestore()
  const user = await db.collection('users').doc(ownerUid).get()
  if (!user.exists || user.data().role !== 'owner' || !user.data().companyId) throw new Error('A securely onboarded owner profile is required')
  const companyId = user.data().companyId
  const company = db.collection('companies').doc(companyId)
  await db.runTransaction(async (transaction) => {
    if (!(await transaction.get(company)).exists) throw new Error('Onboarded company not found')
    transaction.set(company, { integrations: { whatsapp: { enabled: true, phoneNumberId } }, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true })
    transaction.set(company.collection('pilot').doc('config'), {
      enabled: true, whatsappEnabled: true, outboundEnabled: false,
      automaticRepliesEnabled: false, aiRepliesEnabled: false,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(), updatedBy: ownerUid
    }, { merge: true })
    transaction.set(db.collection('integrationSecrets').doc(companyId), { whatsappAccessToken: accessToken, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true })
  })
  console.log(`Staging pilot configuration prepared for company ${companyId}; outbound messaging remains disabled.`)
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
