import * as admin from 'firebase-admin'

const db = admin.firestore()

const planDefinitions: Record<string, any> = {
  free: {
    name: 'Free',
    limits: {
      agents: 1,
      whatsappMessages: 100,
      openAiTokens: 10000
    }
  },
  starter: {
    name: 'Starter',
    limits: {
      agents: 3,
      whatsappMessages: 1000,
      openAiTokens: 50000
    }
  },
  pro: {
    name: 'Pro',
    limits: {
      agents: 10,
      whatsappMessages: 5000,
      openAiTokens: 200000
    }
  },
  enterprise: {
    name: 'Enterprise',
    limits: {
      agents: 25,
      whatsappMessages: 20000,
      openAiTokens: 1000000
    }
  }
}

export async function updateCompanySubscription(companyId: string, planId: string, source = 'manual') {
  if (!planDefinitions[planId]) {
    throw new Error('Plan no válido')
  }

  const subscription = {
    plan: planId,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    source,
    benefits: planDefinitions[planId].limits
  }

  await db.collection('companies').doc(companyId).update({
    plan: planId,
    subscription,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  })

  await db.collection('companies').doc(companyId).collection('subscriptionHistory').add({
    plan: planId,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    source
  })

  return { plan: planId, benefits: planDefinitions[planId].limits }
}
