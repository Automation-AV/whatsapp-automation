const assert = require('node:assert/strict')
const { test } = require('node:test')

const {
  normalizeWhatsAppIntegration,
  resolveWhatsAppCredentialSource,
  resolveWhatsAppServerConfiguration,
  serializeWhatsAppDashboardView,
} = require('../lib/whatsappIntegration')
const {
  buildInitialCompany,
  buildInitialIntegrationSecrets,
} = require('../lib/onboarding')

function tenantStore(companies, credentials) {
  const reads = []
  return {
    reads,
    async getCompany(companyId) {
      reads.push(`company:${companyId}`)
      return companies[companyId] ?? null
    },
    async getCredentialDocument(companyId) {
      reads.push(`credential:${companyId}`)
      return credentials[companyId] ?? null
    },
  }
}

test('resolves public configuration and credential reference by the same companyId', async () => {
  const store = tenantStore({
    'company-a': {
      integrations: {
        whatsapp: {
          enabled: true,
          mode: 'coexistence',
          connectionStatus: 'connected',
          phoneNumberId: '11111111',
        },
      },
    },
    'company-b': {
      integrations: {
        whatsapp: {
          enabled: true,
          mode: 'cloud_api',
          connectionStatus: 'pending',
          phoneNumberId: '22222222',
        },
      },
    },
  }, {
    'company-a': { whatsapp: { tokenSecretRef: 'secret/company-a/meta' } },
    'company-b': { whatsapp: { tokenSecretRef: 'secret/company-b/meta' } },
  })

  const companyA = await resolveWhatsAppServerConfiguration('company-a', { store })
  const companyB = await resolveWhatsAppServerConfiguration('company-b', { store })

  assert.equal(companyA.integration.phoneNumberId, '11111111')
  assert.equal(companyA.integration.tokenSecretRef, 'secret/company-a/meta')
  assert.deepEqual(companyA.credentialSource, {
    kind: 'secret_reference',
    tokenSecretRef: 'secret/company-a/meta',
  })
  assert.equal(companyB.integration.phoneNumberId, '22222222')
  assert.equal(companyB.integration.tokenSecretRef, 'secret/company-b/meta')
  assert.deepEqual(store.reads, [
    'company:company-a',
    'credential:company-a',
    'company:company-b',
    'credential:company-b',
  ])
})

test('keeps tenant configurations isolated and rejects invalid or missing companies', async () => {
  const store = tenantStore({
    'company-a': {
      integrations: { whatsapp: { mode: 'coexistence' } },
    },
  }, {
    'company-b': { whatsapp: { tokenSecretRef: 'secret/company-b/meta' } },
  })

  const companyA = await resolveWhatsAppServerConfiguration('company-a', { store })
  assert.equal(companyA.integration.tokenSecretRef, null)
  assert.deepEqual(companyA.credentialSource, { kind: 'missing_secret_reference' })
  await assert.rejects(
    resolveWhatsAppServerConfiguration('company-b', { store }),
    /Company not found/,
  )
  await assert.rejects(
    resolveWhatsAppServerConfiguration('company-a/other', { store }),
    /Invalid companyId/,
  )
})

test('uses global credentials only for legacy mode, including old documents without mode', () => {
  const legacy = normalizeWhatsAppIntegration({
    enabled: true,
    phoneNumberId: '12345678',
  })
  const globals = {
    META_ACCESS_TOKEN: 'legacy-access-token',
    META_APP_SECRET: 'legacy-app-secret',
  }

  assert.equal(legacy.mode, 'legacy')
  assert.equal(legacy.connectionStatus, 'connected')
  assert.deepEqual(resolveWhatsAppCredentialSource(legacy, globals), {
    kind: 'legacy_global',
    credentials: {
      accessToken: 'legacy-access-token',
      appSecret: 'legacy-app-secret',
    },
  })

  const coexistence = normalizeWhatsAppIntegration(
    { mode: 'coexistence' },
    { tokenSecretRef: 'secret/company-a/meta' },
  )
  assert.deepEqual(resolveWhatsAppCredentialSource(coexistence, globals), {
    kind: 'secret_reference',
    tokenSecretRef: 'secret/company-a/meta',
  })
})

test('dashboard serialization masks identifiers and excludes all credential material', () => {
  const view = serializeWhatsAppDashboardView({
    enabled: true,
    mode: 'coexistence',
    connectionStatus: 'connected',
    wabaId: '987654321012345',
    phoneNumberId: '123456789012345',
    tokenSecretRef: 'secret/company-a/meta',
    accessToken: 'plain-access-token',
    appSecret: 'plain-app-secret',
    oauthCode: 'oauth-code',
    tokenExpiresAt: '2027-01-02T03:04:05.000Z',
    subscribedAt: new Date('2026-08-03T10:00:00.000Z'),
    lastValidatedAt: { toDate: () => new Date('2026-08-03T11:00:00.000Z') },
    updatedAt: '2026-08-03T12:00:00.000Z',
  })
  const serialized = JSON.stringify(view)

  assert.deepEqual(view, {
    enabled: true,
    configured: true,
    mode: 'coexistence',
    connectionStatus: 'connected',
    wabaIdMasked: '••••••••2345',
    phoneNumberIdMasked: '••••••••2345',
    tokenExpiresAt: '2027-01-02T03:04:05.000Z',
    subscribedAt: '2026-08-03T10:00:00.000Z',
    lastValidatedAt: '2026-08-03T11:00:00.000Z',
    updatedAt: '2026-08-03T12:00:00.000Z',
  })
  assert.equal(/tokenSecretRef|accessToken|appSecret|oauthCode/.test(serialized), false)
  assert.equal(/secret\/company|plain-access|plain-app|oauth-code/.test(serialized), false)
  assert.equal(serialized.includes('987654321012345'), false)
  assert.equal(serialized.includes('123456789012345'), false)
})

test('onboarding initializes the full public model and a separate server-only reference', () => {
  const timestamp = { sentinel: 'serverTimestamp' }
  const company = buildInitialCompany('  Acme  ', timestamp)
  const credentialDocument = buildInitialIntegrationSecrets(timestamp)

  assert.equal(company.name, 'Acme')
  assert.deepEqual(company.integrations.whatsapp, {
    enabled: false,
    mode: 'legacy',
    connectionStatus: 'disconnected',
    wabaId: null,
    phoneNumberId: null,
    tokenExpiresAt: null,
    subscribedAt: null,
    permissions: [],
    lastValidatedAt: null,
    updatedAt: timestamp,
  })
  assert.equal('tokenSecretRef' in company.integrations.whatsapp, false)
  assert.deepEqual(credentialDocument, {
    whatsapp: { tokenSecretRef: null },
    updatedAt: timestamp,
  })
})
