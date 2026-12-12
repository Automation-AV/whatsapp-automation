const assert = require('node:assert/strict')
const { test } = require('node:test')

const { HttpError } = require('../lib/auth')
const {
  EMBEDDED_SIGNUP_SESSION_TTL_MS,
  EmbeddedSignupError,
  EmbeddedSignupService,
  hashOpaqueValue,
  REQUIRED_EMBEDDED_SIGNUP_PERMISSIONS,
} = require('../lib/embeddedSignup')
const {
  completeWhatsAppEmbeddedSignupHandler,
  startWhatsAppEmbeddedSignupHandler,
} = require('../lib/embeddedSignupFunction')

const NOW = Date.parse('2026-08-03T12:00:00.000Z')
const APP_ID = '123456789012345'
const CONFIG_ID = '987654321012345'
const WABA_ID = '111111111111111'
const PHONE_NUMBER_ID = '222222222222222'
const COMPANY_ID = 'company-a'
const caller = { uid: 'owner-a', companyId: COMPANY_ID, role: 'owner' }

class FakeSessionStore {
  constructor() {
    this.companies = new Set([COMPANY_ID, 'company-b'])
    this.sessions = new Map()
    this.rates = new Map()
    this.completed = []
  }

  async companyExists(companyId) {
    return this.companies.has(companyId)
  }

  async createSession(input) {
    const rateKey = `${input.uid}:${input.companyId}`
    const rate = this.rates.get(rateKey)
    const active = rate && rate.expiresAtMs > input.createdAtMs
    const count = active ? rate.count : 0
    if (count >= input.rateLimit) return 'rate_limited'
    if (this.sessions.has(input.stateHash)) return 'collision'
    this.rates.set(rateKey, {
      count: count + 1,
      expiresAtMs: active
        ? rate.expiresAtMs
        : input.createdAtMs + input.rateWindowMs,
    })
    this.sessions.set(input.stateHash, { ...input, status: 'pending' })
    return 'created'
  }

  async claimSession(input) {
    const session = this.sessions.get(input.stateHash)
    if (
      !session
      || session.uid !== input.uid
      || session.companyId !== input.companyId
      || session.mode !== input.mode
    ) return 'invalid'
    if (session.expiresAtMs <= input.nowMs) {
      session.status = 'expired'
      return 'expired'
    }
    if (session.status !== 'pending') return 'used'
    if (session.nonceHash !== input.nonceHash) return 'invalid_nonce'
    session.status = 'processing'
    session.attemptHash = input.attemptHash
    return 'claimed'
  }

  async completeSession(input) {
    const session = this.sessions.get(input.stateHash)
    if (
      !session
      || session.status !== 'processing'
      || session.attemptHash !== input.attemptHash
      || session.uid !== input.uid
      || session.companyId !== input.companyId
    ) return false
    session.status = 'consumed'
    delete session.attemptHash
    this.completed.push({ ...input })
    return true
  }

  async failSession(input) {
    const session = this.sessions.get(input.stateHash)
    if (
      session?.status === 'processing'
      && session.attemptHash === input.attemptHash
    ) {
      session.status = 'failed'
      session.failureCode = input.failureCode
      delete session.attemptHash
    }
  }
}

function testSetup(overrides = {}) {
  let now = NOW
  const store = overrides.store || new FakeSessionStore()
  const calls = { exchange: [], inspect: [], assets: [], storeToken: [] }
  const meta = {
    async exchangeCode(code) {
      calls.exchange.push(code)
      return {
        accessToken: 'mock-sensitive-access-token',
        expiresAtMs: now + 60 * 60 * 1_000,
      }
    },
    async inspectAccessToken(token) {
      calls.inspect.push(token)
      return {
        appId: APP_ID,
        isValid: true,
        expiresAtMs: now + 60 * 60 * 1_000,
        dataAccessExpiresAtMs: now + 30 * 60 * 1_000,
        permissions: [...REQUIRED_EMBEDDED_SIGNUP_PERMISSIONS],
        granularScopes: [{
          permission: 'whatsapp_business_management',
          targetIds: [WABA_ID],
        }],
      }
    },
    async validateAssets(token, wabaId, phoneNumberId) {
      calls.assets.push({ token, wabaId, phoneNumberId })
      return { wabaId, phoneNumberId, phoneBelongsToWaba: true }
    },
    ...overrides.meta,
  }
  const tokenStore = {
    async addAccessTokenVersion(companyId, token) {
      calls.storeToken.push({ companyId, token })
      return 'projects/safe-project/secrets/tenant-hash/versions/latest'
    },
    ...overrides.tokenStore,
  }
  const service = new EmbeddedSignupService(
    { appId: APP_ID, configId: CONFIG_ID, graphApiVersion: 'v23.0' },
    store,
    meta,
    tokenStore,
    { now: () => now },
  )
  return {
    service,
    store,
    calls,
    setNow(value) { now = value },
  }
}

async function start(setup, companyCaller = caller) {
  return setup.service.start(companyCaller, {
    companyId: companyCaller.companyId,
    mode: 'coexistence',
  })
}

function completion(started, overrides = {}) {
  return {
    companyId: COMPANY_ID,
    mode: 'coexistence',
    state: started.state,
    nonce: started.nonce,
    authorizationCode: 'mock-sensitive-authorization-code',
    sessionInfo: {
      waba_id: WABA_ID,
      phone_number_id: PHONE_NUMBER_ID,
    },
    ...overrides,
  }
}

function responseRecorder() {
  const result = { status: 0, body: null, headers: {} }
  return {
    result,
    value: {
      setHeader(name, value) { result.headers[name] = value },
      status(status) { result.status = status; return this },
      json(body) { result.body = body; return this },
      send(body) { result.body = body; return this },
    },
  }
}

test('start function rejects an unauthenticated caller', async () => {
  const response = responseRecorder()
  let serviceCalled = false
  await startWhatsAppEmbeddedSignupHandler(
    { method: 'POST', headers: {}, body: { companyId: COMPANY_ID } },
    response.value,
    {
      resolveCaller: async () => {
        throw new HttpError(401, 'Authentication required')
      },
      getService: () => {
        serviceCalled = true
        return testSetup().service
      },
    },
  )
  assert.equal(response.result.status, 401)
  assert.deepEqual(response.result.body, { error: 'Authentication required' })
  assert.equal(serviceCalled, false)
})

test('complete function rejects an unauthenticated caller', async () => {
  const response = responseRecorder()
  let serviceCalled = false
  await completeWhatsAppEmbeddedSignupHandler(
    { method: 'POST', headers: {}, body: { companyId: COMPANY_ID } },
    response.value,
    {
      resolveCaller: async () => {
        throw new HttpError(401, 'Authentication required')
      },
      getService: () => {
        serviceCalled = true
        return testSetup().service
      },
    },
  )
  assert.equal(response.result.status, 401)
  assert.deepEqual(response.result.body, { error: 'Authentication required' })
  assert.equal(serviceCalled, false)
})

test('rejects a caller attempting to start for another company', async () => {
  const setup = testSetup()
  await assert.rejects(
    setup.service.start(caller, {
      companyId: 'company-b',
      mode: 'coexistence',
    }),
    (error) => error instanceof EmbeddedSignupError
      && error.code === 'CROSS_TENANT_ACCESS',
  )
  assert.equal(setup.store.sessions.size, 0)
})

test('rejects a caller attempting to complete for another company', async () => {
  const setup = testSetup()
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(
      { uid: 'owner-b', companyId: 'company-b', role: 'owner' },
      completion(started),
    ),
    (error) => error.code === 'CROSS_TENANT_ACCESS',
  )
  assert.equal(setup.calls.exchange.length, 0)
})

test('start stores only state and nonce hashes with a maximum ten-minute TTL', async () => {
  const setup = testSetup()
  const started = await start(setup)
  const session = setup.store.sessions.get(hashOpaqueValue(started.state))

  assert.ok(session)
  assert.equal(session.stateHash, hashOpaqueValue(started.state))
  assert.equal(session.nonceHash, hashOpaqueValue(started.nonce))
  assert.equal(session.expiresAtMs - session.createdAtMs, EMBEDDED_SIGNUP_SESSION_TTL_MS)
  assert.ok(session.expiresAtMs - session.createdAtMs <= 10 * 60 * 1_000)
  assert.equal(JSON.stringify(session).includes(started.state), false)
  assert.equal(JSON.stringify(session).includes(started.nonce), false)
  assert.deepEqual(Object.keys(started).sort(), [
    'appId', 'configId', 'expiresAt', 'graphApiVersion', 'nonce', 'state',
  ])
})

test('accepts a valid state and persists only the Secret Manager reference', async () => {
  const setup = testSetup()
  const started = await start(setup)
  const result = await setup.service.complete(caller, completion(started))
  const persisted = setup.store.completed[0]
  const serializedResult = JSON.stringify(result)
  const serializedPersistence = JSON.stringify(persisted)

  assert.equal(setup.calls.exchange.length, 1)
  assert.equal(setup.calls.storeToken.length, 1)
  assert.equal(persisted.companyId, COMPANY_ID)
  assert.match(persisted.tokenSecretRef, /versions\/latest$/)
  assert.equal(serializedPersistence.includes('mock-sensitive-access-token'), false)
  assert.equal(serializedPersistence.includes('mock-sensitive-authorization-code'), false)
  assert.equal(serializedResult.includes('mock-sensitive'), false)
  assert.equal(serializedResult.includes('tokenSecretRef'), false)
  assert.equal(serializedResult.includes(WABA_ID), false)
  assert.equal(serializedResult.includes(PHONE_NUMBER_ID), false)
  assert.equal(result.mode, 'coexistence')
  assert.equal(result.connectionStatus, 'connected')
})

test('rejects an expired state before contacting Meta', async () => {
  const setup = testSetup()
  const started = await start(setup)
  setup.setNow(NOW + EMBEDDED_SIGNUP_SESSION_TTL_MS + 1)
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'STATE_EXPIRED' && error.status === 410,
  )
  assert.equal(setup.calls.exchange.length, 0)
})

test('rejects a consumed state', async () => {
  const setup = testSetup()
  const started = await start(setup)
  await setup.service.complete(caller, completion(started))
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'STATE_ALREADY_USED',
  )
})

test('rejects an invalid nonce without contacting Meta', async () => {
  const setup = testSetup()
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started, {
      nonce: 'A'.repeat(43),
    })),
    (error) => error.code === 'INVALID_NONCE',
  )
  assert.equal(setup.calls.exchange.length, 0)
})

test('replay never exchanges or stores a token twice', async () => {
  const setup = testSetup()
  const started = await start(setup)
  const request = completion(started)
  await setup.service.complete(caller, request)
  await assert.rejects(setup.service.complete(caller, request), /already used/)
  assert.equal(setup.calls.exchange.length, 1)
  assert.equal(setup.calls.storeToken.length, 1)
})

test('sanitizes a failed authorization code exchange and consumes the attempt', async () => {
  const sensitiveCode = 'mock-sensitive-authorization-code'
  const setup = testSetup({
    meta: {
      async exchangeCode() {
        throw new Error(`provider included ${sensitiveCode}`)
      },
    },
  })
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => {
      assert.equal(error.code, 'CODE_EXCHANGE_FAILED')
      assert.equal(String(error).includes(sensitiveCode), false)
      return true
    },
  )
  const session = setup.store.sessions.get(hashOpaqueValue(started.state))
  assert.equal(session.status, 'failed')
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'STATE_ALREADY_USED',
  )
})

test('rejects a token issued for a different Meta App ID', async () => {
  const setup = testSetup({
    meta: { async inspectAccessToken() {
      return {
        appId: '999999999999999', isValid: true,
        expiresAtMs: NOW + 60_000, dataAccessExpiresAtMs: NOW + 60_000,
        permissions: [...REQUIRED_EMBEDDED_SIGNUP_PERMISSIONS],
        granularScopes: [{ permission: 'whatsapp_business_management', targetIds: [WABA_ID] }],
      }
    } },
  })
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'APP_ID_MISMATCH',
  )
  assert.equal(setup.calls.storeToken.length, 0)
})

test('rejects an expired Meta token', async () => {
  const setup = testSetup({
    meta: { async inspectAccessToken() {
      return {
        appId: APP_ID, isValid: true,
        expiresAtMs: NOW - 1, dataAccessExpiresAtMs: NOW + 60_000,
        permissions: [...REQUIRED_EMBEDDED_SIGNUP_PERMISSIONS],
        granularScopes: [{ permission: 'whatsapp_business_management', targetIds: [WABA_ID] }],
      }
    } },
  })
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'TOKEN_INVALID',
  )
})

test('rejects an access token missing either WhatsApp permission', async (t) => {
  for (const granted of ['whatsapp_business_management', 'whatsapp_business_messaging']) {
    await t.test(`only ${granted}`, async () => {
      const setup = testSetup({
        meta: { async inspectAccessToken() {
          return {
            appId: APP_ID, isValid: true,
            expiresAtMs: NOW + 60_000, dataAccessExpiresAtMs: NOW + 60_000,
            permissions: [granted],
            granularScopes: [{ permission: 'whatsapp_business_management', targetIds: [WABA_ID] }],
          }
        } },
      })
      const started = await start(setup)
      await assert.rejects(
        setup.service.complete(caller, completion(started)),
        (error) => error.code === 'INSUFFICIENT_PERMISSIONS',
      )
      assert.equal(setup.calls.assets.length, 0)
      assert.equal(setup.calls.storeToken.length, 0)
    })
  }
})

test('rejects a WABA outside the granular token grant with both WhatsApp permissions', async () => {
  const setup = testSetup()
  const started = await start(setup)
  const request = completion(started, {
    sessionInfo: { wabaId: '333333333333333' },
  })
  await assert.rejects(
    setup.service.complete(caller, request),
    (error) => error.code === 'WABA_NOT_AUTHORIZED',
  )
  assert.equal(setup.calls.assets.length, 0)
  assert.equal(setup.calls.storeToken.length, 0)
})

test('rejects a WABA not returned by Graph validation', async () => {
  const setup = testSetup({ meta: {
    async validateAssets(_token, _wabaId, phoneNumberId) {
      return {
        wabaId: '333333333333333',
        phoneNumberId,
        phoneBelongsToWaba: true,
      }
    },
  } })
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'INVALID_WABA_ID',
  )
})

test('rejects a phone number that does not belong to the WABA', async () => {
  const setup = testSetup({ meta: {
    async validateAssets(_token, wabaId, phoneNumberId) {
      return { wabaId, phoneNumberId, phoneBelongsToWaba: false }
    },
  } })
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started)),
    (error) => error.code === 'INVALID_PHONE_NUMBER_ID',
  )
})

test('rejects any mode other than coexistence', async () => {
  const setup = testSetup()
  const started = await start(setup)
  await assert.rejects(
    setup.service.complete(caller, completion(started, { mode: 'cloud_api' })),
    (error) => error.code === 'COEXISTENCE_REQUIRED',
  )
  assert.equal(setup.calls.exchange.length, 0)
})

test('rate limits repeated start attempts atomically', async () => {
  const setup = testSetup()
  for (let attempt = 0; attempt < 5; attempt += 1) await start(setup)
  await assert.rejects(
    start(setup),
    (error) => error.code === 'RATE_LIMITED' && error.status === 429,
  )
  assert.equal(setup.store.sessions.size, 5)
})

test('concurrent completion is idempotent and stores one token version', async () => {
  const setup = testSetup()
  const started = await start(setup)
  const request = completion(started)
  const results = await Promise.allSettled([
    setup.service.complete(caller, request),
    setup.service.complete(caller, request),
  ])
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  assert.equal(results.filter((result) => result.status === 'rejected').length, 1)
  assert.equal(setup.calls.exchange.length, 1)
  assert.equal(setup.calls.storeToken.length, 1)
  assert.equal(setup.store.completed.length, 1)
})

test('handler errors and logs never expose code, token, App Secret, state or nonce', async () => {
  const sensitive = [
    'private-code', 'private-token', 'private-app-secret',
    'private-state', 'private-nonce',
  ]
  const logs = []
  const originalError = console.error
  const originalLog = console.log
  console.error = (...values) => logs.push(values.join(' '))
  console.log = (...values) => logs.push(values.join(' '))
  const response = responseRecorder()
  try {
    await completeWhatsAppEmbeddedSignupHandler(
      {
        method: 'POST', headers: {},
        body: { authorizationCode: sensitive.join('-') },
      },
      response.value,
      {
        resolveCaller: async () => caller,
        getService: () => ({
          async complete() { throw new Error(sensitive.join(' ')) },
        }),
      },
    )
  } finally {
    console.error = originalError
    console.log = originalLog
  }
  assert.equal(response.result.status, 500)
  const exposed = `${JSON.stringify(response.result.body)} ${logs.join(' ')}`
  for (const value of sensitive) assert.equal(exposed.includes(value), false)
  assert.deepEqual(logs, [])
})

test('Meta v4 Coexistence with only waba_id and both WhatsApp permissions resolves only an unambiguous Graph phone number', async (t) => {
  const axios = require('axios')
  const { AxiosMetaEmbeddedSignupClient } = require('../lib/metaEmbeddedSignup')
  const graph = new AxiosMetaEmbeddedSignupClient({
    appId: APP_ID, appSecret: 'synthetic-only', graphApiVersion: 'v23.0', now: () => NOW,
  })
  const permissions = ['whatsapp_business_management', 'whatsapp_business_messaging']
  for (const [label, data, paging, expected] of [
    ['unique', [{ id: PHONE_NUMBER_ID }], undefined, true],
    ['empty', [], undefined, false],
    ['ambiguous', [{ id: PHONE_NUMBER_ID }, { id: '333333333333333' }], undefined, false],
    ['incomplete', [{ id: PHONE_NUMBER_ID }], { next: 'https://example.test/next' }, false],
  ]) {
    await t.test(label, async (sub) => {
      const paths = []
      sub.mock.method(axios, 'post', async (url) => {
        assert.equal(new URL(url).pathname, '/v23.0/oauth/access_token')
        return { data: { access_token: 'synthetic-access-token', expires_in: 3_600 } }
      })
      sub.mock.method(axios, 'get', async (url) => {
        const path = new URL(url).pathname.replace('/v23.0/', '')
        paths.push(path)
        if (path === 'debug_token') return { data: { data: {
          app_id: APP_ID,
          is_valid: true,
          expires_at: (NOW + 60_000) / 1_000,
          scopes: permissions,
          granular_scopes: [{ scope: 'whatsapp_business_management', target_ids: [WABA_ID] }],
        } } }
        if (path === WABA_ID) return { data: { id: WABA_ID } }
        if (path === WABA_ID + '/phone_numbers') return { data: { data, paging } }
        if (path === PHONE_NUMBER_ID) return { data: { id: PHONE_NUMBER_ID } }
        assert.fail('Unexpected Graph request')
      })
      const setup = testSetup({ meta: {
        exchangeCode: graph.exchangeCode.bind(graph),
        inspectAccessToken: graph.inspectAccessToken.bind(graph),
        validateAssets: graph.validateAssets.bind(graph),
      } })
      const started = await start(setup)
      const request = completion(started, { sessionInfo: { wabaId: WABA_ID } })
      if (expected) {
        const result = await setup.service.complete(caller, request)
        assert.equal(result.connectionStatus, 'connected')
        assert.equal(setup.store.completed[0].phoneNumberId, PHONE_NUMBER_ID)
        assert.equal(setup.calls.storeToken.length, 1)
      } else {
        await assert.rejects(setup.service.complete(caller, request),
          (error) => error.code === 'INVALID_PHONE_NUMBER_ID')
        assert.equal(setup.store.completed.length, 0)
        assert.equal(setup.calls.storeToken.length, 0)
      }
      assert.equal(paths.includes(PHONE_NUMBER_ID), expected)
    })
  }
})
