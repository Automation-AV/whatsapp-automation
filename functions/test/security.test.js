const assert = require('node:assert/strict')
const { test } = require('node:test')
const { authorizeProfile, getBearerToken, HttpError, verifyFirebaseToken } = require('../lib/auth')
const { onboardOnce } = require('../lib/onboarding')
const { isValidMetaSignature, processMessageOnce, verifyMetaChallenge } = require('../lib/webhookSecurity')
const { createHmac } = require('node:crypto')

test('missing and malformed tokens return authentication errors', async () => {
  assert.throws(() => getBearerToken({ headers: {} }), (error) => error instanceof HttpError && error.status === 401)
  await assert.rejects(verifyFirebaseToken({ headers: { authorization: 'Bearer invalid' } }, async () => { throw new Error('invalid') }), (error) => error.status === 401)
})

test('rejects cross-tenant access and companyId body spoofing', () => {
  assert.throws(() => authorizeProfile('uid', { companyId: 'company-a', role: 'agent' }, 'company-b', ['agent']), (error) => error.status === 403)
})

test('rejects roles outside the endpoint allowlist', () => {
  assert.throws(() => authorizeProfile('uid', { companyId: 'company-a', role: 'agent' }, undefined, ['owner', 'admin']), (error) => error.status === 403)
})

test('onboarding returns the existing profile without creating another company', async () => {
  let creates = 0
  const existing = { uid: 'uid', companyId: 'company-a', role: 'owner' }
  const result = await onboardOnce(existing, async () => { creates += 1; return existing })
  assert.equal(result.alreadyOnboarded, true)
  assert.equal(creates, 0)
})

test('verifies Meta GET challenges', () => {
  assert.equal(verifyMetaChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': 'token', 'hub.challenge': 'challenge' }, 'token'), 'challenge')
  assert.equal(verifyMetaChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': 'challenge' }, 'token'), null)
})

test('rejects incomplete and invalid Meta GET challenges', () => {
  assert.equal(verifyMetaChallenge({ 'hub.mode': 'subscribe', 'hub.challenge': 'challenge' }, 'token'), null)
  assert.equal(verifyMetaChallenge({ 'hub.mode': 'publish', 'hub.verify_token': 'token', 'hub.challenge': 'challenge' }, 'token'), null)
})

test('rejects invalid webhook signatures', () => {
  assert.equal(isValidMetaSignature(Buffer.from('payload'), 'sha256=deadbeef', 'secret'), false)
  const signature = `sha256=${createHmac('sha256', 'secret').update('payload').digest('hex')}`
  assert.equal(isValidMetaSignature(Buffer.from('payload'), signature, 'secret'), true)
})

test('processes a message ID only once', async () => {
  const claimed = new Set()
  let processed = 0
  const claim = async (id) => claimed.has(id) ? false : (claimed.add(id), true)
  await processMessageOnce('message-1', claim, async () => { processed += 1 })
  await processMessageOnce('message-1', claim, async () => { processed += 1 })
  assert.equal(processed, 1)
})
