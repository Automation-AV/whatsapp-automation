const assert = require('node:assert/strict')
const { test } = require('node:test')
const { authorizeProfile, getBearerToken, HttpError, verifyFirebaseToken } = require('../lib/auth')
const { onboardOnce } = require('../lib/onboarding')
const { isValidMetaSignature, processMessageOnce, verifyMetaChallenge } = require('../lib/webhookSecurity')
const { handleCors } = require('../lib/firebaseRuntime')
const { createHmac } = require('node:crypto')

function corsResponse() {
  return {
    headers: {},
    statusCode: null,
    body: null,
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(value) { this.body = value; return this },
    send(value) { this.body = value; return this },
  }
}

function corsRequest(origin, method = 'POST') {
  return { method, headers: { origin } }
}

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

test('allows production, develop, and local CORS origins', () => {
  const origins = [
    'https://whatsapp-automation-steel.vercel.app',
    'https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]

  for (const origin of origins) {
    const response = corsResponse()
    assert.equal(handleCors(corsRequest(origin), response), false)
    assert.equal(response.statusCode, null)
    assert.equal(response.headers['Access-Control-Allow-Origin'], origin)
  }
})

test('rejects external CORS origins with HTTP 403', () => {
  const response = corsResponse()

  assert.equal(handleCors(corsRequest('https://attacker.example'), response), true)
  assert.equal(response.statusCode, 403)
  assert.deepEqual(response.body, { error: 'Origin not allowed' })
})

test('authorizes OPTIONS with HTTP 204', () => {
  const response = corsResponse()

  assert.equal(handleCors(corsRequest('https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app', 'OPTIONS'), response), true)
  assert.equal(response.statusCode, 204)
  assert.equal(response.body, '')
  assert.equal(response.headers['Access-Control-Allow-Origin'], 'https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app')
})

test('gives CORS_ALLOWED_ORIGINS priority over defaults', () => {
  const previous = process.env.CORS_ALLOWED_ORIGINS
  process.env.CORS_ALLOWED_ORIGINS = 'https://configured.example'

  try {
    const configured = corsResponse()
    assert.equal(handleCors(corsRequest('https://configured.example'), configured), false)
    assert.equal(configured.headers['Access-Control-Allow-Origin'], 'https://configured.example')

    const defaultOrigin = corsResponse()
    assert.equal(handleCors(corsRequest('https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app'), defaultOrigin), true)
    assert.equal(defaultOrigin.statusCode, 403)
  } finally {
    if (previous === undefined) delete process.env.CORS_ALLOWED_ORIGINS
    else process.env.CORS_ALLOWED_ORIGINS = previous
  }
})
