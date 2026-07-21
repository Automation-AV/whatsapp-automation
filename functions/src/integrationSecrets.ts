import * as admin from 'firebase-admin'

interface IntegrationSecrets {
  whatsappAccessToken?: string
  googleCalendarAccessToken?: string
}

export async function getIntegrationSecrets(companyId: string): Promise<IntegrationSecrets> {
  const snapshot = await admin.firestore().collection('integrationSecrets').doc(companyId).get()
  if (!snapshot.exists) throw new Error('Server integration secrets are not configured')
  return snapshot.data() as IntegrationSecrets
}
