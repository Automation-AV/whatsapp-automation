import * as admin from 'firebase-admin'

interface IntegrationSecrets {
  whatsappAccessToken?: string
  googleCalendarAccessToken?: string
}

export async function getIntegrationSecrets(companyId: string): Promise<IntegrationSecrets> {
  const snapshot = await admin.firestore().collection('integrationSecrets').doc(companyId).get()
  const stored = snapshot.exists ? snapshot.data() as IntegrationSecrets : {}
  return {
    ...stored,
    whatsappAccessToken: process.env.META_ACCESS_TOKEN
  }
}
