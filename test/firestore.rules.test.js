const assert = require('node:assert/strict')
const { after, before, beforeEach, test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing')
const { doc, getDoc, setDoc, updateDoc } = require('firebase/firestore')

let environment
const projectId = 'demo-whatsapp-rules'

before(async () => {
  environment = await initializeTestEnvironment({ projectId, firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } })
})
beforeEach(async () => {
  await environment.clearFirestore()
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'users/owner-a'), { companyId: 'company-a', role: 'owner' })
    await setDoc(doc(db, 'users/admin-a'), { companyId: 'company-a', role: 'admin' })
    await setDoc(doc(db, 'users/agent-a'), { companyId: 'company-a', role: 'agent' })
    await setDoc(doc(db, 'users/owner-b'), { companyId: 'company-b', role: 'owner' })
    await setDoc(doc(db, 'companies/company-a'), { name: 'A', integrations: { whatsapp: { enabled: false } } })
    await setDoc(doc(db, 'companies/company-b'), { name: 'B' })
    await setDoc(doc(db, 'companies/company-a/leads/lead-a'), { name: 'Lead A' })
    await setDoc(doc(db, 'companies/company-b/leads/lead-b'), { name: 'Lead B' })
    await setDoc(doc(db, 'companies/company-a/pilot/config'), { pilotEnabled: false })
    await setDoc(doc(db, 'integrationSecrets/company-a'), { secretReference: 'server-only' })
    await setDoc(doc(db, 'whatsappEmbeddedSignupSessions/state-hash'), { companyId: 'company-a', status: 'pending' })
    await setDoc(doc(db, 'whatsappEmbeddedSignupRateLimits/rate-hash'), { companyId: 'company-a', count: 1 })
  })
})
after(async () => environment?.cleanup())

test('rejects unauthenticated and cross-tenant reads and writes', async () => {
  await assertFails(getDoc(doc(environment.unauthenticatedContext().firestore(), 'companies/company-a')))
  const agent = environment.authenticatedContext('agent-a').firestore()
  await assertFails(getDoc(doc(agent, 'companies/company-b')))
  await assertFails(setDoc(doc(agent, 'companies/company-b/leads/new'), { name: 'spoofed' }))
})

test('allows owner/admin operations explicitly permitted by rules', async () => {
  const owner = environment.authenticatedContext('owner-a').firestore()
  const admin = environment.authenticatedContext('admin-a').firestore()
  await assertSucceeds(getDoc(doc(owner, 'companies/company-a')))
  await assertSucceeds(setDoc(doc(admin, 'companies/company-a/agents/agent-1'), { name: 'Pilot agent' }))
})

test('agent cannot change subscriptions, integration configuration, or pilot flags', async () => {
  const agent = environment.authenticatedContext('agent-a').firestore()
  await assertFails(setDoc(doc(agent, 'companies/company-a/subscription/current'), { plan: 'pro' }))
  await assertFails(updateDoc(doc(agent, 'companies/company-a'), { integrations: { whatsapp: { enabled: true } } }))
  await assertFails(updateDoc(doc(agent, 'companies/company-a/pilot/config'), { pilotEnabled: true }))
})

test('users cannot change role or companyId', async () => {
  const agent = environment.authenticatedContext('agent-a').firestore()
  await assertFails(updateDoc(doc(agent, 'users/agent-a'), { role: 'owner' }))
  await assertFails(updateDoc(doc(agent, 'users/agent-a'), { companyId: 'company-b' }))
})

test('clients cannot write audit logs or access integration secrets', async () => {
  const owner = environment.authenticatedContext('owner-a').firestore()
  const otherOwner = environment.authenticatedContext('owner-b').firestore()
  await assertFails(setDoc(doc(owner, 'companies/company-a/auditLogs/log-1'), { type: 'client-write' }))
  await assertFails(getDoc(doc(owner, 'integrationSecrets/company-a')))
  await assertFails(getDoc(doc(otherOwner, 'integrationSecrets/company-a')))
  await assertFails(setDoc(doc(owner, 'integrationSecrets/company-a'), { whatsappAccessToken: 'spoofed' }))
  await assertFails(setDoc(doc(owner, 'integrationSecrets/company-a/providers/whatsapp'), { tokenSecretRef: 'spoofed' }))
  await assertFails(getDoc(doc(owner, 'whatsappEmbeddedSignupSessions/state-hash')))
  await assertFails(setDoc(doc(owner, 'whatsappEmbeddedSignupSessions/client-state'), { stateHash: 'spoofed' }))
  await assertFails(getDoc(doc(owner, 'whatsappEmbeddedSignupRateLimits/rate-hash')))
  await assertFails(setDoc(doc(owner, 'whatsappEmbeddedSignupRateLimits/client-rate'), { count: 0 }))
})

test('ordinary clients cannot change feature flags', async () => {
  const owner = environment.authenticatedContext('owner-a').firestore()
  await assertFails(updateDoc(doc(owner, 'companies/company-a/pilot/config'), { automaticRepliesEnabled: true }))
})
