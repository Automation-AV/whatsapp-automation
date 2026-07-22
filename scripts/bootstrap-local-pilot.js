const admin = require('firebase-admin')

const DEFAULT_PROJECT_ID = 'demo-whatsapp-pilot'
const COMPANY_ID = 'pilot-company-local'
const ADMIN_UID = 'pilot-admin-local'

function assertLocalEmulator(projectId, emulatorHost) {
  if (!/^demo-/.test(projectId) || !/^(127\.0\.0\.1|localhost):\d+$/.test(emulatorHost || '')) {
    throw new Error('Local pilot bootstrap requires a demo-* project and FIRESTORE_EMULATOR_HOST on localhost')
  }
}

function fixtureDocuments() {
  return {
    company: {
      name: 'Empresa Piloto Ficticia',
      vertical: 'demo',
      plan: 'pilot',
      fixture: true,
      activationState: 'draft',
      integrations: {
        whatsapp: { enabled: false },
        googleCalendar: { enabled: false }
      }
    },
    user: {
      uid: ADMIN_UID,
      companyId: COMPANY_ID,
      role: 'admin',
      fixture: true,
      profile: { name: 'Administrador Piloto Ficticio', email: 'pilot-admin@example.invalid' }
    },
    pilot: {
      pilotEnabled: false,
      whatsappEnabled: false,
      outboundEnabled: false,
      automaticRepliesEnabled: false,
      aiRepliesEnabled: false,
      activationState: 'disabled',
      fixture: true
    }
  }
}

function assertCompatibleFixture(existing, expected, label) {
  if (!existing) return
  if (existing.fixture !== true) throw new Error(`${label} already exists and is not a local fixture`)
  if (label === 'user' && (existing.companyId !== expected.companyId || existing.role !== expected.role)) {
    throw new Error('Existing local fixture user has incompatible tenant or role')
  }
}

async function bootstrapLocalPilot() {
  const projectId = process.env.GCLOUD_PROJECT || DEFAULT_PROJECT_ID
  assertLocalEmulator(projectId, process.env.FIRESTORE_EMULATOR_HOST)
  if (admin.apps.length === 0) admin.initializeApp({ projectId })
  const db = admin.firestore()
  const fixture = fixtureDocuments()
  const companyRef = db.collection('companies').doc(COMPANY_ID)
  const userRef = db.collection('users').doc(ADMIN_UID)
  const pilotRef = companyRef.collection('pilot').doc('config')

  await db.runTransaction(async (transaction) => {
    const [company, user, pilot] = await Promise.all([
      transaction.get(companyRef), transaction.get(userRef), transaction.get(pilotRef)
    ])
    assertCompatibleFixture(company.data(), fixture.company, 'company')
    assertCompatibleFixture(user.data(), fixture.user, 'user')
    assertCompatibleFixture(pilot.data(), fixture.pilot, 'pilot')
    transaction.set(companyRef, { ...fixture.company, updatedAt: admin.firestore.FieldValue.serverTimestamp() })
    transaction.set(userRef, { ...fixture.user, updatedAt: admin.firestore.FieldValue.serverTimestamp() })
    transaction.set(pilotRef, { ...fixture.pilot, updatedAt: admin.firestore.FieldValue.serverTimestamp() })
  })
  console.log(JSON.stringify({ event: 'local_pilot_bootstrap_complete', projectId, companyId: COMPANY_ID, adminUid: ADMIN_UID }))
}

if (require.main === module) {
  bootstrapLocalPilot().catch((error) => {
    console.error(JSON.stringify({ event: 'local_pilot_bootstrap_failed', code: 'BOOTSTRAP_FAILED' }))
    process.exitCode = 1
  })
}

module.exports = { ADMIN_UID, COMPANY_ID, assertCompatibleFixture, assertLocalEmulator, bootstrapLocalPilot, fixtureDocuments }
