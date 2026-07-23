const assert = require('node:assert/strict')
const { test } = require('node:test')
const { DISABLED_PILOT_FLAGS } = require('../lib/pilot')
const { processPilotMessage } = require('../lib/pilotMessageProcessor')
const { buildReadinessResponse } = require('../lib/readiness')
const { isValidMetaSignature } = require('../lib/webhookSecurity')
const { postWhatsAppText, WhatsAppProviderError } = require('../lib/whatsappProvider')

function dependencies(overrides = {}) {
  const calls = { persisted: [], replies: [], logs: [] }
  return {
    calls,
    value: {
      resolveTenant: async () => ({ companyId: 'company-a' }),
      claimMessage: async () => true,
      persistInbound: async (...args) => calls.persisted.push(args),
      getFlags: async () => DISABLED_PILOT_FLAGS,
      sendReply: async (...args) => calls.replies.push(args),
      log: (event, metadata) => calls.logs.push({ event, metadata }),
      ...overrides
    }
  }
}

const message = { id: 'wamid-1', from: 'contact-1', type: 'text', text: { body: 'Hello\u0000 pilot' }, timestamp: '1' }

test('resolves tenant by server-side phone number ID and rejects unknown numbers', async () => {
  let resolvedPhoneId
  const known = dependencies({ resolveTenant: async (phoneId) => { resolvedPhoneId = phoneId; return { companyId: 'company-a' } } })
  assert.equal(await processPilotMessage('phone-1', message, known.value), 'recorded')
  assert.equal(resolvedPhoneId, 'phone-1')
  const unknown = dependencies({ resolveTenant: async () => null })
  assert.equal(await processPilotMessage('unknown', message, unknown.value), 'unknown-tenant')
  assert.equal(unknown.calls.persisted.length, 0)
})

test('persists a sanitized inbound message under the resolved tenant', async () => {
  const setup = dependencies()
  await processPilotMessage('phone-1', message, setup.value)
  assert.equal(setup.calls.persisted.length, 1)
  assert.equal(setup.calls.persisted[0][0], 'company-a')
  assert.equal(setup.calls.persisted[0][3], 'Hello  pilot')
})

test('deduplicates processing after idempotent inbound persistence', async () => {
  const setup = dependencies({ claimMessage: async () => false })
  assert.equal(await processPilotMessage('phone-1', message, setup.value), 'duplicate')
  assert.equal(setup.calls.persisted.length, 1)
  assert.equal(setup.calls.replies.length, 0)
})

test('a persistence failure does not claim the message and remains retryable', async () => {
  let persistenceAttempts = 0
  let claims = 0
  const setup = dependencies({
    persistInbound: async () => { persistenceAttempts += 1; if (persistenceAttempts === 1) throw new Error('temporary persistence failure') },
    claimMessage: async () => { claims += 1; return true }
  })
  await assert.rejects(processPilotMessage('phone-1', message, setup.value), /temporary persistence failure/)
  assert.equal(claims, 0)
  assert.equal(await processPilotMessage('phone-1', message, setup.value), 'recorded')
  assert.equal(claims, 1)
})

test('disabled pilot records inbound and skips outbound reply', async () => {
  const setup = dependencies()
  assert.equal(await processPilotMessage('phone-1', message, setup.value), 'recorded')
  assert.equal(setup.calls.replies.length, 0)
})

test('enabled pilot with outbound disabled records inbound and skips outbound reply', async () => {
  const setup = dependencies({ getFlags: async () => ({ pilotEnabled: true, whatsappEnabled: true, outboundEnabled: false, automaticRepliesEnabled: true, aiRepliesEnabled: false }) })
  assert.equal(await processPilotMessage('phone-1', message, setup.value), 'recorded')
  assert.equal(setup.calls.persisted.length, 1)
  assert.equal(setup.calls.replies.length, 0)
})

test('resolved tenant controls persistence and ignores identifiers from message content', async () => {
  const spoofed = { ...message, companyId: 'company-b', text: { body: 'companyId=company-b' } }
  const setup = dependencies({ resolveTenant: async () => ({ companyId: 'company-a' }) })
  await processPilotMessage('phone-a', spoofed, setup.value)
  assert.equal(setup.calls.persisted[0][0], 'company-a')
  assert.notEqual(setup.calls.persisted[0][0], spoofed.companyId)
})

test('enabled deterministic reply uses the fixed acknowledgement', async () => {
  const setup = dependencies({ getFlags: async () => ({ pilotEnabled: true, whatsappEnabled: true, outboundEnabled: true, automaticRepliesEnabled: true, aiRepliesEnabled: false }) })
  assert.equal(await processPilotMessage('phone-1', message, setup.value), 'replied')
  assert.match(setup.calls.replies[0][2], /^Gracias por tu mensaje/)
})

test('invalid Meta signature is rejected', () => {
  assert.equal(isValidMetaSignature(Buffer.from('payload'), 'sha256=deadbeef', 'staging-secret'), false)
})

test('valid Meta signature is accepted', () => {
  const { createHmac } = require('node:crypto')
  const payload = Buffer.from('{"entry":[]}')
  const signature = `sha256=${createHmac('sha256', 'staging-secret').update(payload).digest('hex')}`
  assert.equal(isValidMetaSignature(payload, signature, 'staging-secret'), true)
})

test('provider errors are sanitized and no real request is sent', async () => {
  const mockPost = async () => { const error = new Error('token=super-secret body=private'); error.code = 'ECONNRESET'; error.response = { status: 503 }; throw error }
  await assert.rejects(postWhatsAppText('phone-1', { accessToken: 'super-secret', appSecret: 'app-secret' }, 'contact', 'private', mockPost), (error) => {
    assert.ok(error instanceof WhatsAppProviderError)
    assert.equal(error.failure.code, 'ECONNRESET')
    assert.equal(error.failure.status, 503)
    assert.doesNotMatch(error.message, /super-secret|private/)
    return true
  })
})

test('readiness response exposes booleans but no credentials', () => {
  const response = buildReadinessResponse({ firebaseInitialized: true, nonSecretConfigurationPresent: true, whatsappIntegrationConfigured: true, serverSecretsConfigured: true, flags: DISABLED_PILOT_FLAGS })
  const serialized = JSON.stringify(response)
  assert.equal(response.status, 'ready')
  assert.doesNotMatch(serialized, /super-secret|accessToken|authorization|private-message/i)
})
