const assert = require('node:assert/strict')
const { test } = require('node:test')

const {
  SecretManagerAdapterError,
  WhatsAppSecretManagerAdapter,
} = require('../lib/secretManager')
const {
  resolveWhatsAppMetaCredentials,
} = require('../lib/integrationSecrets')

class FakeSecretManagerClient {
  constructor() {
    this.secrets = new Map()
    this.calls = {
      get: [],
      create: [],
      add: [],
      access: [],
    }
    this.accessError = null
  }

  async getSecret({ name }) {
    this.calls.get.push(name)
    if (!this.secrets.has(name)) throw Object.assign(new Error('not found'), { code: 5 })
    return [{ name }]
  }

  async createSecret({ parent, secretId }) {
    this.calls.create.push({ parent, secretId })
    const name = `${parent}/secrets/${secretId}`
    if (this.secrets.has(name)) throw Object.assign(new Error('exists'), { code: 6 })
    this.secrets.set(name, [])
    return [{ name }]
  }

  async addSecretVersion({ parent, payload }) {
    this.calls.add.push(parent)
    const versions = this.secrets.get(parent)
    if (!versions) throw Object.assign(new Error('not found'), { code: 5 })
    versions.push(Buffer.from(payload.data))
    return [{ name: `${parent}/versions/${versions.length}` }]
  }

  async accessSecretVersion({ name }) {
    this.calls.access.push(name)
    if (this.accessError) throw this.accessError
    const parent = name.slice(0, name.lastIndexOf('/versions/latest'))
    const versions = this.secrets.get(parent)
    if (!versions?.length) throw Object.assign(new Error('not found'), { code: 5 })
    return [{ payload: { data: Buffer.from(versions.at(-1)) } }]
  }
}

function adapter(client = new FakeSecretManagerClient(), options = {}) {
  return new WhatsAppSecretManagerAdapter({
    projectId: 'safe-project-123',
    secretPrefix: 'ava-whatsapp-token',
    client,
    ...options,
  })
}

test('derives deterministic, opaque and isolated references per company', () => {
  const secrets = adapter()
  const companyA = secrets.referenceForCompany('company-a')
  const companyB = secrets.referenceForCompany('company-b')

  assert.match(
    companyA,
    /^projects\/safe-project-123\/secrets\/ava-whatsapp-token-[a-f0-9]{32}\/versions\/latest$/,
  )
  assert.notEqual(companyA, companyB)
  assert.equal(companyA.includes('company-a'), false)
  assert.equal(secrets.referenceForCompany('company-a'), companyA)
})

test('creates a company secret once and adds a new version on rotation', async () => {
  const client = new FakeSecretManagerClient()
  const secrets = adapter(client)
  const firstRef = await secrets.addAccessTokenVersion('company-a', 'token-v1')
  const rotatedRef = await secrets.rotateAccessToken('company-a', 'token-v2')

  assert.equal(firstRef, rotatedRef)
  assert.equal(firstRef.includes('token-v1'), false)
  assert.equal(client.calls.create.length, 1)
  assert.equal(client.calls.add.length, 2)
  assert.equal(await secrets.resolveAccessToken('company-a', firstRef), 'token-v2')
})

test('reads a valid tenant reference and rejects another tenant reference', async () => {
  const client = new FakeSecretManagerClient()
  const secrets = adapter(client)
  const companyARef = await secrets.addAccessTokenVersion('company-a', 'tenant-a-token')
  const companyBRef = await secrets.addAccessTokenVersion('company-b', 'tenant-b-token')

  assert.equal(
    await secrets.resolveAccessToken('company-a', companyARef),
    'tenant-a-token',
  )
  await assert.rejects(
    secrets.resolveAccessToken('company-a', companyBRef),
    (error) => error instanceof SecretManagerAdapterError
      && error.code === 'INVALID_SECRET_REFERENCE',
  )
  assert.equal(client.calls.access.includes(companyBRef), false)
})

test('rejects invalid company identifiers before any Secret Manager call', async () => {
  const client = new FakeSecretManagerClient()
  const secrets = adapter(client)
  const invalidIds = ['', '../company', 'company/child', ' company', 'company name', 'á-company']

  for (const companyId of invalidIds) {
    await assert.rejects(
      secrets.ensureCompanySecret(companyId),
      (error) => error instanceof SecretManagerAdapterError
        && error.code === 'INVALID_COMPANY_ID',
    )
  }
  assert.equal(client.calls.get.length, 0)
  assert.equal(client.calls.create.length, 0)
})

test('rejects references outside the authorized project, prefix or version', async () => {
  const client = new FakeSecretManagerClient()
  const secrets = adapter(client)
  const validRef = secrets.referenceForCompany('company-a')
  const invalidRefs = [
    validRef.replace('safe-project-123', 'foreign-project-9'),
    validRef.replace('ava-whatsapp-token', 'foreign-prefix'),
    validRef.replace('/versions/latest', '/versions/1'),
    `${validRef}/../../foreign`,
  ]

  for (const tokenSecretRef of invalidRefs) {
    await assert.rejects(
      secrets.resolveAccessToken('company-a', tokenSecretRef),
      (error) => error instanceof SecretManagerAdapterError
        && error.code === 'INVALID_SECRET_REFERENCE',
    )
  }
  assert.equal(client.calls.access.length, 0)
})

test('cloud API and coexistence never fall back to the global access token', async () => {
  const environment = {
    META_ACCESS_TOKEN: 'forbidden-global-token',
    META_APP_SECRET: 'global-app-secret',
  }
  let resolverCalls = 0
  const tokenResolver = {
    async resolveAccessToken(companyId, tokenSecretRef) {
      resolverCalls += 1
      assert.equal(companyId, 'company-a')
      assert.equal(tokenSecretRef, 'opaque-secret-reference')
      return 'tenant-secret-manager-token'
    },
  }

  for (const mode of ['cloud_api', 'coexistence']) {
    await assert.rejects(
      resolveWhatsAppMetaCredentials({
        companyId: 'company-a',
        integration: { mode },
        credentialSource: { kind: 'missing_secret_reference' },
      }, { environment, tokenResolver }),
      /not configured/,
    )

    const credentials = await resolveWhatsAppMetaCredentials({
      companyId: 'company-a',
      integration: { mode },
      credentialSource: {
        kind: 'secret_reference',
        tokenSecretRef: 'opaque-secret-reference',
      },
    }, { environment, tokenResolver })
    assert.deepEqual(credentials, {
      accessToken: 'tenant-secret-manager-token',
      appSecret: 'global-app-secret',
    })
  }
  assert.equal(resolverCalls, 2)

  await assert.rejects(
    resolveWhatsAppMetaCredentials({
      companyId: 'company-a',
      integration: { mode: 'coexistence' },
      credentialSource: {
        kind: 'secret_reference',
        tokenSecretRef: 'opaque-secret-reference',
      },
    }, {
      environment,
      tokenResolver: {
        async resolveAccessToken() {
          throw new Error('Secret Manager unavailable')
        },
      },
    }),
    /credential resolution failed/,
  )
})

test('legacy mode preserves the existing global credential fallback exactly', async () => {
  let resolverCalled = false
  const credentials = await resolveWhatsAppMetaCredentials({
    companyId: 'legacy-company',
    integration: { mode: 'legacy' },
    credentialSource: {
      kind: 'legacy_global',
      credentials: {
        accessToken: 'legacy-access-token',
        appSecret: 'legacy-app-secret',
      },
    },
  }, {
    environment: {
      META_ACCESS_TOKEN: 'different-value-is-not-re-read',
      META_APP_SECRET: 'different-value-is-not-re-read',
    },
    tokenResolver: {
      async resolveAccessToken() {
        resolverCalled = true
        return 'unexpected'
      },
    },
  })

  assert.deepEqual(credentials, {
    accessToken: 'legacy-access-token',
    appSecret: 'legacy-app-secret',
  })
  assert.equal(resolverCalled, false)
})

test('errors and logs never expose token contents', async () => {
  const client = new FakeSecretManagerClient()
  const secrets = adapter(client)
  const token = 'must-never-appear-in-errors-or-logs'
  const tokenSecretRef = await secrets.addAccessTokenVersion('company-a', token)
  client.accessError = new Error(`provider failure included ${token}`)
  const capturedLogs = []
  const originalError = console.error
  console.error = (...values) => capturedLogs.push(values.join(' '))

  try {
    await assert.rejects(
      secrets.resolveAccessToken('company-a', tokenSecretRef),
      (error) => {
        assert.equal(String(error).includes(token), false)
        assert.equal(String(error).includes(tokenSecretRef), false)
        return error.code === 'SECRET_OPERATION_FAILED'
      },
    )
  } finally {
    console.error = originalError
  }

  assert.equal(capturedLogs.join(' ').includes(token), false)
  assert.deepEqual(capturedLogs, [])
})

test('cache is keyed by reference and invalidated immediately after rotation', async () => {
  const client = new FakeSecretManagerClient()
  let now = 1_000
  const secrets = adapter(client, { cacheTtlMs: 30_000, now: () => now })
  const tokenSecretRef = await secrets.addAccessTokenVersion('company-a', 'token-v1')

  assert.equal(await secrets.resolveAccessToken('company-a', tokenSecretRef), 'token-v1')
  now += 1_000
  assert.equal(await secrets.resolveAccessToken('company-a', tokenSecretRef), 'token-v1')
  assert.equal(client.calls.access.length, 1)

  await secrets.rotateAccessToken('company-a', 'token-v2')
  assert.equal(await secrets.resolveAccessToken('company-a', tokenSecretRef), 'token-v2')
  assert.equal(client.calls.access.length, 2)
})
