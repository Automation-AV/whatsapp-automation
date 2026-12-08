const assert = require('node:assert/strict')
const { test } = require('node:test')
const { authorizeProfile, getBearerToken, HttpError, verifyFirebaseToken } = require('../lib/auth')
const { onboardOnce } = require('../lib/onboarding')
const { isValidMetaSignature, processMessageOnce, verifyMetaChallenge } = require('../lib/webhookSecurity')
const { handleCors } = require('../lib/firebaseRuntime')
const { handleManageAgents } = require('../lib/agentFunction')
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

function jsonResponse() {
  return {
    statusCode: null,
    body: null,
    headers: {},
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(value) { this.body = value; return this },
    send(value) { this.body = value; return this },
  }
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

test('manageAgents handles CORS and methods before authentication', async () => {
  let authenticationCalls = 0
  const dependencies = {
    resolveCaller: async () => { authenticationCalls += 1; throw new Error('must not authenticate') },
  }

  const optionsResponse = jsonResponse()
  await handleManageAgents(corsRequest('https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app', 'OPTIONS'), optionsResponse, dependencies)
  assert.equal(optionsResponse.statusCode, 204)
  assert.equal(authenticationCalls, 0)

  const methodResponse = jsonResponse()
  await handleManageAgents(corsRequest('https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app', 'GET'), methodResponse, dependencies)
  assert.equal(methodResponse.statusCode, 405)
  assert.equal(authenticationCalls, 0)

  const externalResponse = jsonResponse()
  await handleManageAgents(corsRequest('https://external.example'), externalResponse, dependencies)
  assert.equal(externalResponse.statusCode, 403)
  assert.equal(authenticationCalls, 0)
})

test('manageAgents enforces authentication and write roles', async () => {
  const unauthorized = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'create' } }, unauthorized, {
    resolveCaller: async () => { throw new HttpError(401, 'Authentication required') },
  })
  assert.equal(unauthorized.statusCode, 401)

  const forbidden = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'create' } }, forbidden, {
    resolveCaller: async (_req, roles) => {
      assert.deepEqual(roles, ['owner', 'admin', 'manager'])
      throw new HttpError(403, 'Insufficient permissions')
    },
  })
  assert.equal(forbidden.statusCode, 403)
})

test('manageAgents performs isolated CRUD with an allowlisted agent contract', async () => {
  const store = new Map()
  let collectionCompanyId
  const collection = {
    doc(id) {
      const documentId = id || `agent-${store.size + 1}`
      return {
        id: documentId,
        async create(data) { store.set(documentId, data) },
        async update(data) { store.set(documentId, { ...store.get(documentId), ...data }) },
        async delete() { store.delete(documentId) },
      }
    },
    async get() {
      return { docs: [...store.entries()].map(([id, data]) => ({ id, data: () => data })) }
    },
  }
  const dependencies = {
    resolveCaller: async (_req, roles) => {
      assert.deepEqual(roles, ['owner', 'admin', 'manager'])
      return { uid: 'uid-a', companyId: 'company-a', role: 'owner' }
    },
    getCollection(companyId) { collectionCompanyId = companyId; return collection },
    serverTimestamp: () => 'SERVER_TIMESTAMP',
  }
  const agent = {
    name: 'Recepción', type: 'recepcionista', description: 'Atiende', personality: 'Clara',
    instructions: 'Saluda', enabled: true, tools: ['crm'], secret: 'must-not-persist',
  }

  const invalid = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'create', agent } }, invalid, dependencies)
  assert.equal(invalid.statusCode, 400)
  assert.equal(store.size, 0)

  delete agent.secret
  const created = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'create', companyId: 'company-b', agent } }, created, dependencies)
  assert.equal(created.statusCode, 201)
  assert.equal(collectionCompanyId, 'company-a')
  assert.equal(store.get('agent-1').secret, undefined)

  const listed = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'list' } }, listed, { ...dependencies, resolveCaller: async (_req, roles) => {
    assert.deepEqual(roles, ['owner', 'admin', 'manager', 'agent'])
    return { uid: 'uid-a', companyId: 'company-a', role: 'agent' }
  } })
  assert.equal(listed.statusCode, null)
  assert.equal(listed.body.length, 1)

  const updated = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'update', agentId: 'agent-1', agent: { enabled: false } } }, updated, dependencies)
  assert.equal(updated.body.id, 'agent-1')
  assert.equal(store.get('agent-1').enabled, false)

  const removed = jsonResponse()
  await handleManageAgents({ ...corsRequest('http://localhost:3000'), body: { action: 'delete', agentId: 'agent-1' } }, removed, dependencies)
  assert.equal(removed.body.id, 'agent-1')
  assert.equal(store.size, 0)
})
