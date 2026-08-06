const test = require('node:test')
const assert = require('node:assert/strict')

const {
  runPreflight,
} = require('../scripts/staging-preflight')

const projectId = 'aut-whatsapp-staging'

const firebaseConfig = {
  projects: {
    default: projectId,
    staging: projectId,
  },
}

function validEnvironment(overrides = {}) {
  return {
    APP_ENV: 'staging',
    FIREBASE_PROJECT_ID: projectId,
    FUNCTIONS_REGION: 'europe-west1',
    APP_BASE_URL:
      'https://whatsapp-automation-steel.vercel.app',
    FUNCTIONS_BASE_URL:
      'https://europe-west1-aut-whatsapp-staging.cloudfunctions.net',
    CORS_ALLOWED_ORIGINS:
      'https://whatsapp-automation-steel.vercel.app',

    META_APP_ID: '123456789012345',
    META_EMBEDDED_SIGNUP_CONFIG_ID: '987654321098765',
    META_GRAPH_API_VERSION: 'v23.0',

    NEXT_PUBLIC_META_APP_ID: '123456789012345',
    NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID:
      '987654321098765',
    NEXT_PUBLIC_META_GRAPH_API_VERSION: 'v23.0',
    NEXT_PUBLIC_APP_BASE_URL:
      'https://whatsapp-automation-steel.vercel.app',
    NEXT_PUBLIC_WHATSAPP_MODE: 'coexistence',
    NEXT_PUBLIC_FUNCTIONS_BASE_URL:
      'https://europe-west1-aut-whatsapp-staging.cloudfunctions.net',
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,

    GCP_SECRET_MANAGER_PROJECT_ID: projectId,
    WHATSAPP_TOKEN_SECRET_PREFIX: 'ava-whatsapp-token',
    META_APP_SECRET_REFERENCE: 'META_APP_SECRET',
    META_WEBHOOK_VERIFY_TOKEN_SECRET:
      'META_WEBHOOK_VERIFY_TOKEN',

    CONFIRM_STAGING_DEPLOY: projectId,
    ...overrides,
  }
}

function execute({
  environment = validEnvironment(),
  branch = 'develop',
  status = '',
  config = firebaseConfig,
  checkSecret = () => true,
} = {}) {
  const logs = []

  const result = runPreflight({
    environment,
    firebaseConfig: config,
    checkSecret,
    git: (...args) => (
      args[0] === 'symbolic-ref' ? branch : status
    ),
    logger: {
      log(message) {
        logs.push(String(message))
      },
    },
  })

  return { result, logs }
}

test('passes with coherent staging configuration', () => {
  const { result } = execute()

  assert.equal(result.ready, true)
  assert.equal(result.projectId, projectId)
  assert.equal(result.region, 'europe-west1')
  assert.equal(result.graphApiVersion, 'v23.0')
  assert.equal(result.mode, 'coexistence')
})

test('rejects a branch other than develop', () => {
  assert.throws(
    () => execute({ branch: 'main' }),
    /branch must be develop/,
  )
})

test('rejects a dirty working tree', () => {
  assert.throws(
    () => execute({ status: ' M file.js' }),
    /working tree must be clean/,
  )
})

test('rejects an unexpected Firebase project', () => {
  assert.throws(
    () => execute({
      config: {
        projects: {
          default: 'other-project',
          staging: 'other-project',
        },
      },
    }),
    /unexpected Firebase project/,
  )
})

test('rejects missing public configuration', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        NEXT_PUBLIC_META_APP_ID: undefined,
      }),
    }),
    /NEXT_PUBLIC_META_APP_ID is missing or invalid/,
  )
})

test('rejects frontend and backend App ID mismatch', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        NEXT_PUBLIC_META_APP_ID: '111111111111111',
      }),
    }),
    /Meta App IDs do not match/,
  )
})

test('rejects Graph API versions other than v23.0', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        META_GRAPH_API_VERSION: 'v22.0',
      }),
    }),
    /META_GRAPH_API_VERSION does not match/,
  )
})

test('rejects HTTP staging origins', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        APP_BASE_URL: 'http://example.com',
      }),
    }),
    /APP_BASE_URL must use HTTPS/,
  )
})

test('rejects an unexpected Functions host', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        FUNCTIONS_BASE_URL:
          'https://europe-west1-other-project.cloudfunctions.net',
      }),
    }),
    /unexpected Functions host/,
  )
})

test('rejects modes other than coexistence', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        NEXT_PUBLIC_WHATSAPP_MODE: 'migration',
      }),
    }),
    /NEXT_PUBLIC_WHATSAPP_MODE does not match/,
  )
})

test('rejects raw secrets in the deployment shell', () => {
  assert.throws(
    () => execute({
      environment: validEnvironment({
        META_APP_SECRET: 'should-not-be-here',
      }),
    }),
    /META_APP_SECRET must not be present/,
  )
})


test('rejects a missing or inaccessible Firebase secret', () => {
  assert.throws(
    () => execute({
      checkSecret: (name) => name !== 'META_APP_SECRET',
    }),
    /META_APP_SECRET secret resource is missing or inaccessible/,
  )
})

test('sanitizes output and masks Meta identifiers', () => {
  const environment = validEnvironment()
  const { result, logs } = execute({ environment })
  const serialized = JSON.stringify({ result, logs })

  assert.equal(
    serialized.includes(environment.META_APP_ID),
    false,
  )

  assert.equal(
    serialized.includes(
      environment.META_EMBEDDED_SIGNUP_CONFIG_ID,
    ),
    false,
  )

  assert.match(result.appIdMasked, /^•+\d{4}$/)
  assert.match(result.configIdMasked, /^•+\d{4}$/)
})
