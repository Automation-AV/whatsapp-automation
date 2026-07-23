const assert = require('node:assert/strict')
const { test } = require('node:test')
const { normalizeMetaMessage, SUPPORTED_META_MESSAGE_TYPES } = require('../lib/metaMessage')
const { metaMetric } = require('../lib/metrics')
const { handleMetaWebhook } = require('../lib/metaWebhookHandler')
const { createAppSecretProof } = require('../lib/metaGraph')
const { postWhatsAppTemplate, postWhatsAppText, WhatsAppProviderError } = require('../lib/whatsappProvider')
const { createHmac } = require('node:crypto')

const testCredentials = { accessToken: 'test-token', appSecret: 'test-app-secret' }

function responseRecorder() {
  const result = { statusCode: 0, body: '', headers: {} }
  return {
    result,
    value: {
      status(code) { result.statusCode = code; return this },
      set(name, value) { result.headers[name] = value; return this },
      send(body) { result.body = body; return this }
    }
  }
}

function signedRequest(body, overrides = {}) {
  const rawBody = Buffer.from(JSON.stringify(body))
  const signature = `sha256=${createHmac('sha256', 'app-secret').update(rawBody).digest('hex')}`
  return { method: 'POST', rawBody, body, headers: { 'x-hub-signature-256': signature }, ...overrides }
}

function webhookDependencies(overrides = {}) {
  const calls = { messages: [], statuses: [], logs: [] }
  const claims = new Set()
  return {
    calls,
    value: {
      verifyToken: 'verify-token', appSecret: 'app-secret',
      resolveTenant: async () => ({ companyId: 'company-test' }),
      processMessage: async (...args) => { calls.messages.push(args); return 'recorded' },
      claimStatus: async (_companyId, key) => claims.has(key) ? false : (claims.add(key), true),
      recordStatus: async (...args) => calls.statuses.push(args),
      log: (severity, event, metadata) => calls.logs.push({ severity, event, metadata }),
      ...overrides
    }
  }
}

const whatsappEvent = (value) => ({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value }] }] })

test('normalizes all pilot inbound Meta message types without downloading media', () => {
  const fixtures = {
    text: { type: 'text', text: { body: 'hello' } },
    image: { type: 'image', image: { id: 'media-image', mime_type: 'image/jpeg', caption: 'photo' } },
    audio: { type: 'audio', audio: { id: 'media-audio', mime_type: 'audio/ogg' } },
    document: { type: 'document', document: { id: 'media-document', mime_type: 'application/pdf', filename: 'file.pdf' } },
    location: { type: 'location', location: { latitude: 40.4, longitude: -3.7, name: 'Test place' } },
    contacts: { type: 'contacts', contacts: [{ name: { formatted_name: 'Test Contact' } }] }
  }
  assert.deepEqual([...SUPPORTED_META_MESSAGE_TYPES], Object.keys(fixtures))
  for (const [type, fixture] of Object.entries(fixtures)) assert.equal(normalizeMetaMessage(fixture).type, type)
  assert.equal(normalizeMetaMessage(fixtures.contacts).content.contactCount, 1)
  assert.equal(normalizeMetaMessage(fixtures.location).content.latitude, 40.4)
})

test('bounds excessive media metadata and ignores contact phone numbers', () => {
  const oversized = 'x'.repeat(1000)
  const document = normalizeMetaMessage({ type: 'document', document: { id: oversized, mime_type: oversized, sha256: oversized, filename: oversized, caption: oversized } })
  assert.equal(document.content.mediaId.length, 200)
  assert.equal(document.content.mimeType.length, 100)
  assert.equal(document.content.sha256.length, 128)
  assert.equal(document.content.filename.length, 255)
  assert.equal(document.text.length, 1000)
  const contact = normalizeMetaMessage({ type: 'contacts', contacts: [{ name: { formatted_name: oversized }, phones: [{ phone: 'not-stored' }, { phone: 'also-not-stored' }] }] })
  assert.equal(contact.content.displayNames[0].length, 255)
  assert.doesNotMatch(JSON.stringify(contact), /not-stored|also-not-stored/)
})

test('builds structured metrics without payloads or credentials', () => {
  const metric = metaMetric('meta_processing_latency_ms', { durationMs: 42, outcome: 'recorded', companyId: 'company-a' })
  assert.deepEqual(metric, { metric: 'meta_processing_latency_ms', value: 1, durationMs: 42, outcome: 'recorded', companyId: 'company-a' })
  assert.doesNotMatch(JSON.stringify(metric), /token|authorization|messageBody/i)
})

test('metric labels are bounded and cannot contain message content or authorization syntax', () => {
  const metric = metaMetric('meta_message_errors', { outcome: 'Bearer private body with spaces', messageType: 'text\nsecret', durationMs: -4 })
  assert.equal(metric.durationMs, 0)
  assert.ok(metric.outcome.length <= 80)
  assert.doesNotMatch(JSON.stringify(metric), /Bearer private|\n|authorization/i)
})

test('sends a valid template payload through the injected Meta client', async () => {
  let request
  const components = [{ type: 'body', parameters: [{ type: 'text', text: 'Test value' }] }]
  const post = async (...args) => { request = args; return { data: { messages: [{ id: 'wamid-template' }] } } }
  const response = await postWhatsAppTemplate('phone-test', testCredentials, 'recipient-test', 'hello_world', 'en_US', components, post)
  assert.equal(response.messages[0].id, 'wamid-template')
  assert.equal(request[1].type, 'template')
  assert.equal(request[1].template.name, 'hello_world')
  assert.deepEqual(request[1].template.components, components)
  assert.equal(request[2].timeout, 10000)
  assert.equal(request[2].params.appsecret_proof, createAppSecretProof(testCredentials))
})

test('calculates appsecret_proof as a 64-character lowercase SHA-256 HMAC without logging secrets', () => {
  const logs = []
  const originalLog = console.log
  console.log = (...args) => logs.push(args)
  try {
    const proof = createAppSecretProof(testCredentials)
    assert.equal(proof, createHmac('sha256', testCredentials.appSecret).update(testCredentials.accessToken).digest('hex'))
    assert.equal(proof.length, 64)
    assert.match(proof, /^[a-f0-9]{64}$/)
  } finally {
    console.log = originalLog
  }
  assert.deepEqual(logs, [])
})

test('automatically includes appsecret_proof in every outbound Graph request', async () => {
  const requests = []
  const post = async (...args) => {
    requests.push(args)
    return { data: { messages: [{ id: 'wamid-test' }] } }
  }
  await postWhatsAppText('phone-test', testCredentials, 'recipient-test', 'hello', post)
  await postWhatsAppTemplate('phone-test', testCredentials, 'recipient-test', 'hello_world', 'en_US', [], post)
  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.equal(request[2].params.appsecret_proof, createAppSecretProof(testCredentials))
    assert.doesNotMatch(JSON.stringify(request[1]), /test-token|test-app-secret|appsecret_proof/i)
  }
})

test('rejects invalid template language before calling Meta', async () => {
  let called = false
  await assert.rejects(postWhatsAppTemplate('phone-test', testCredentials, 'recipient-test', 'hello_world', 'english', [], async () => { called = true }), (error) => error.failure.code === 'INVALID_TEMPLATE_REQUEST')
  assert.equal(called, false)
})

test('sanitizes provider timeout, Meta 190, and HTTP 429 failures', async () => {
  const cases = [
    [{ code: 'ETIMEDOUT', message: 'request contained private body' }, 'ETIMEDOUT', undefined],
    [{ code: 'ERR_BAD_REQUEST', response: { status: 401, data: { error: { code: 190, message: 'invalid private token' } } } }, 'META_190', 401],
    [{ code: 'ERR_BAD_REQUEST', response: { status: 429, data: { error: { code: 4, message: 'rate limited private body' } } } }, 'META_4', 429]
  ]
  for (const [providerError, code, status] of cases) {
    await assert.rejects(postWhatsAppText('phone-test', testCredentials, 'recipient-test', 'private body', async () => { throw providerError }), (error) => {
      assert.ok(error instanceof WhatsAppProviderError)
      assert.equal(error.failure.code, code)
      assert.equal(error.failure.status, status)
      assert.doesNotMatch(error.message, /private|token/i)
      return true
    })
  }
})

test('rejects a non-JSON provider response as sanitized failure', async () => {
  await assert.rejects(postWhatsAppText('phone-test', testCredentials, 'recipient-test', 'text', async () => ({ data: '<html>bad gateway</html>' })), (error) => {
    assert.equal(error.failure.code, 'INVALID_PROVIDER_RESPONSE')
    assert.doesNotMatch(error.message, /html|gateway/i)
    return true
  })
})

test('webhook rejects unsupported methods with Allow header', async () => {
  const setup = webhookDependencies()
  const res = responseRecorder()
  await handleMetaWebhook({ method: 'PUT', headers: {} }, res.value, setup.value)
  assert.equal(res.result.statusCode, 405)
  assert.equal(res.result.headers.Allow, 'GET, POST')
})

test('webhook rejects missing signature and incorrect algorithm before payload processing', async () => {
  for (const signature of [undefined, 'sha1=deadbeef']) {
    const setup = webhookDependencies()
    const res = responseRecorder()
    await handleMetaWebhook({ method: 'POST', rawBody: Buffer.from('{}'), body: whatsappEvent({ messages: [{ id: 'message-1', from: 'contact' }] }), headers: { 'x-hub-signature-256': signature } }, res.value, setup.value)
    assert.equal(res.result.statusCode, 401)
    assert.equal(setup.calls.messages.length, 0)
  }
})

test('webhook rejects empty and malformed signed payloads', async () => {
  for (const body of [null, 'not-an-object', { object: 'whatsapp_business_account' }]) {
    const setup = webhookDependencies()
    const res = responseRecorder()
    await handleMetaWebhook(signedRequest(body), res.value, setup.value)
    assert.equal(res.result.statusCode, 400)
    assert.equal(setup.calls.messages.length, 0)
  }
})

test('webhook acknowledges unrelated events and skips messages without IDs', async () => {
  const unrelated = webhookDependencies()
  const unrelatedRes = responseRecorder()
  await handleMetaWebhook(signedRequest({ object: 'page', entry: [] }), unrelatedRes.value, unrelated.value)
  assert.equal(unrelatedRes.result.statusCode, 200)
  assert.equal(unrelated.calls.messages.length, 0)

  const missingId = webhookDependencies()
  const missingIdRes = responseRecorder()
  await handleMetaWebhook(signedRequest(whatsappEvent({ metadata: { phone_number_id: 'phone-test' }, messages: [{ from: 'contact-test', type: 'text' }] })), missingIdRes.value, missingId.value)
  assert.equal(missingIdRes.result.statusCode, 200)
  assert.equal(missingId.calls.messages.length, 0)
})

test('valid status update is processed once across duplicate deliveries', async () => {
  const setup = webhookDependencies()
  const body = whatsappEvent({ metadata: { phone_number_id: 'phone-test' }, statuses: [{ id: 'wamid-status', recipient_id: 'contact-test', status: 'delivered' }] })
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const res = responseRecorder()
    await handleMetaWebhook(signedRequest(body), res.value, setup.value)
    assert.equal(res.result.statusCode, 200)
  }
  assert.equal(setup.calls.statuses.length, 1)
  assert.equal(setup.calls.statuses[0][0], 'company-test')
})

test('webhook processing failure returns 500 for provider retry without leaking body or token to logs', async () => {
  const setup = webhookDependencies({ processMessage: async () => { throw new Error('token=test-token private body') } })
  const res = responseRecorder()
  await handleMetaWebhook(signedRequest(whatsappEvent({ metadata: { phone_number_id: 'phone-test' }, messages: [{ id: 'message-1', from: 'contact-test', type: 'text', text: { body: 'private body' } }] })), res.value, setup.value)
  assert.equal(res.result.statusCode, 500)
  assert.doesNotMatch(JSON.stringify(setup.calls.logs), /test-token|private body|authorization/i)
})

test('rejects invalid template payload before calling Meta', async () => {
  let called = false
  await assert.rejects(postWhatsAppTemplate('phone-test', testCredentials, 'recipient-test', '../bad', 'invalid', [], async () => { called = true }), (error) => {
    assert.ok(error instanceof WhatsAppProviderError)
    assert.equal(error.failure.code, 'INVALID_TEMPLATE_REQUEST')
    return true
  })
  assert.equal(called, false)
})
