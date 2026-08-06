const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')

const repositoryRoot = resolve(__dirname, '..')
const alias = 'staging'

const EXPECTED_PROJECT_ID = 'aut-whatsapp-staging'
const EXPECTED_REGION = 'europe-west1'
const EXPECTED_GRAPH_API_VERSION = 'v23.0'
const EXPECTED_WHATSAPP_MODE = 'coexistence'
const META_ID_PATTERN = /^\d{5,32}$/

const FIREBASE_SECRET_NAMES = [
  'META_APP_SECRET',
  'META_WEBHOOK_VERIFY_TOKEN',
  'META_ACCESS_TOKEN',
]

const RAW_SECRET_NAMES = [
  ...FIREBASE_SECRET_NAMES,
  'WHATSAPP_ACCESS_TOKEN',
  'OPENAI_API_KEY',
]

function fail(message) {
  throw new Error(`Staging preflight refused: ${message}`)
}

function git(...args) {
  return execFileSync('git', args, {
    cwd: repositoryRoot,
    encoding: 'utf8',
  }).trim()
}

function required(environment, name) {
  const value = environment[name]

  if (
    typeof value !== 'string'
    || value.length === 0
    || value.trim() !== value
  ) {
    fail(`${name} is missing or invalid`)
  }

  return value
}

function requireExact(environment, name, expected) {
  const value = required(environment, name)

  if (value !== expected) {
    fail(`${name} does not match the expected staging configuration`)
  }

  return value
}

function requireMetaId(environment, name) {
  const value = required(environment, name)

  if (!META_ID_PATTERN.test(value)) {
    fail(`${name} must be a numeric Meta identifier`)
  }

  return value
}

function requireHttpsOrigin(name, value) {
  let url

  try {
    url = new URL(value)
  } catch {
    fail(`${name} must be a valid URL origin`)
  }

  if (url.protocol !== 'https:') {
    fail(`${name} must use HTTPS`)
  }

  if (url.origin !== value) {
    fail(`${name} must contain only an origin without path, query or hash`)
  }

  if (
    url.hostname === 'localhost'
    || url.hostname === '127.0.0.1'
  ) {
    fail(`${name} cannot use localhost in staging`)
  }

  if (url.username || url.password) {
    fail(`${name} cannot contain credentials`)
  }

  return url.origin
}

function maskMetaId(value) {
  const suffix = value.slice(-4)
  const hiddenLength = Math.min(8, Math.max(1, value.length - 4))
  return `${'•'.repeat(hiddenLength)}${suffix}`
}

function readFirebaseConfig() {
  return JSON.parse(
    readFileSync(resolve(repositoryRoot, '.firebaserc'), 'utf8'),
  )
}

function resolveStagingProject(firebaseConfig = readFirebaseConfig()) {
  const projectId = firebaseConfig.projects?.[alias]
  const defaultProjectId = firebaseConfig.projects?.default

  if (!projectId || typeof projectId !== 'string') {
    fail('staging alias is missing')
  }

  if (projectId !== EXPECTED_PROJECT_ID) {
    fail('staging alias points to an unexpected Firebase project')
  }

  if (defaultProjectId !== projectId) {
    fail('default Firebase project must match the staging alias')
  }

  if (/prod|production/i.test(projectId)) {
    fail('production-like project ID')
  }

  if (/ava[-_ ]?os/i.test(projectId)) {
    fail('AVA OS project ID')
  }

  return projectId
}

function checkFirebaseSecretResource(secretName, projectId) {
  const firebaseCli = resolve(
    repositoryRoot,
    'node_modules',
    'firebase-tools',
    'lib',
    'bin',
    'firebase.js',
  )

  execFileSync(
    process.execPath,
    [
      firebaseCli,
      'functions:secrets:get',
      secretName,
      '--project',
      projectId,
    ],
    {
      cwd: repositoryRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )

  return true
}

function validateFirebaseSecretResources(
  projectId,
  checkSecret = checkFirebaseSecretResource,
) {
  for (const secretName of FIREBASE_SECRET_NAMES) {
    let available = false

    try {
      available = checkSecret(secretName, projectId) !== false
    } catch {
      available = false
    }

    if (!available) {
      fail(`${secretName} secret resource is missing or inaccessible`)
    }
  }

  return FIREBASE_SECRET_NAMES.length
}

function validateNoRawSecrets(environment) {
  for (const name of RAW_SECRET_NAMES) {
    const value = environment[name]

    if (typeof value === 'string' && value.length > 0) {
      fail(`${name} must not be present in the deployment shell`)
    }
  }
}

function validateCorsOrigins(environment, appOrigin) {
  const configured = required(environment, 'CORS_ALLOWED_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (!configured.includes(appOrigin)) {
    fail('CORS_ALLOWED_ORIGINS must contain the staging application origin')
  }

  for (const origin of configured) {
    requireHttpsOrigin('CORS_ALLOWED_ORIGINS entry', origin)
  }

  return configured.length
}

function validateSecretContract(environment, projectId) {
  requireExact(
    environment,
    'GCP_SECRET_MANAGER_PROJECT_ID',
    projectId,
  )

  requireExact(
    environment,
    'META_APP_SECRET_REFERENCE',
    'META_APP_SECRET',
  )

  requireExact(
    environment,
    'META_WEBHOOK_VERIFY_TOKEN_SECRET',
    'META_WEBHOOK_VERIFY_TOKEN',
  )

  const prefix = required(
    environment,
    'WHATSAPP_TOKEN_SECRET_PREFIX',
  )

  if (!/^[a-z][a-z0-9-]{2,62}$/.test(prefix)) {
    fail('WHATSAPP_TOKEN_SECRET_PREFIX is invalid')
  }
}

function validateConfiguration(environment, projectId) {
  requireExact(environment, 'APP_ENV', 'staging')
  requireExact(environment, 'FIREBASE_PROJECT_ID', projectId)
  requireExact(environment, 'FUNCTIONS_REGION', EXPECTED_REGION)

  const backendAppId = requireMetaId(environment, 'META_APP_ID')
  const backendConfigId = requireMetaId(
    environment,
    'META_EMBEDDED_SIGNUP_CONFIG_ID',
  )

  requireExact(
    environment,
    'META_GRAPH_API_VERSION',
    EXPECTED_GRAPH_API_VERSION,
  )

  const publicAppId = requireMetaId(
    environment,
    'NEXT_PUBLIC_META_APP_ID',
  )

  const publicConfigId = requireMetaId(
    environment,
    'NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID',
  )

  requireExact(
    environment,
    'NEXT_PUBLIC_META_GRAPH_API_VERSION',
    EXPECTED_GRAPH_API_VERSION,
  )

  requireExact(
    environment,
    'NEXT_PUBLIC_WHATSAPP_MODE',
    EXPECTED_WHATSAPP_MODE,
  )

  requireExact(
    environment,
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
    projectId,
  )

  if (publicAppId !== backendAppId) {
    fail('frontend and backend Meta App IDs do not match')
  }

  if (publicConfigId !== backendConfigId) {
    fail('frontend and backend Embedded Signup Config IDs do not match')
  }

  const appOrigin = requireHttpsOrigin(
    'APP_BASE_URL',
    required(environment, 'APP_BASE_URL'),
  )

  requireExact(
    environment,
    'NEXT_PUBLIC_APP_BASE_URL',
    appOrigin,
  )

  const functionsOrigin = requireHttpsOrigin(
    'FUNCTIONS_BASE_URL',
    required(environment, 'FUNCTIONS_BASE_URL'),
  )

  const expectedFunctionsHostname =
    `${EXPECTED_REGION}-${projectId}.cloudfunctions.net`

  if (new URL(functionsOrigin).hostname !== expectedFunctionsHostname) {
    fail('FUNCTIONS_BASE_URL points to an unexpected Functions host')
  }

  requireExact(
    environment,
    'NEXT_PUBLIC_FUNCTIONS_BASE_URL',
    functionsOrigin,
  )

  const corsOrigins = validateCorsOrigins(environment, appOrigin)

  validateNoRawSecrets(environment)
  validateSecretContract(environment, projectId)

  return {
    appOrigin,
    functionsOrigin,
    appIdMasked: maskMetaId(backendAppId),
    configIdMasked: maskMetaId(backendConfigId),
    corsOrigins,
  }
}

function runPreflight(options = {}) {
  const environment = options.environment || process.env
  const gitCommand = options.git || git
  const logger = options.logger || console
  const firebaseConfig = options.firebaseConfig

  if (
    gitCommand('symbolic-ref', '--short', 'HEAD')
    !== 'develop'
  ) {
    fail('branch must be develop')
  }

  if (gitCommand('status', '--porcelain')) {
    fail('working tree must be clean')
  }

  const projectId = resolveStagingProject(firebaseConfig)

  if (environment.CONFIRM_STAGING_DEPLOY !== projectId) {
    fail(`CONFIRM_STAGING_DEPLOY must exactly equal ${projectId}`)
  }

  const secretResources = validateFirebaseSecretResources(
    projectId,
    options.checkSecret || checkFirebaseSecretResource,
  )

  const configuration = validateConfiguration(
    environment,
    projectId,
  )

  const result = {
    ready: true,
    alias,
    projectId,
    region: EXPECTED_REGION,
    graphApiVersion: EXPECTED_GRAPH_API_VERSION,
    mode: EXPECTED_WHATSAPP_MODE,
    secretResources,
    ...configuration,
  }

  logger.log(
    `Staging deployment guard passed for ${projectId}; `
      + `Meta App ${result.appIdMasked}; `
      + `Config ${result.configIdMasked}.`,
  )

  return result
}

if (require.main === module) {
  try {
    runPreflight()
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : 'Staging preflight refused',
    )
    process.exitCode = 1
  }
}

module.exports = {
  EXPECTED_GRAPH_API_VERSION,
  EXPECTED_PROJECT_ID,
  EXPECTED_REGION,
  EXPECTED_WHATSAPP_MODE,
  FIREBASE_SECRET_NAMES,
  maskMetaId,
  resolveStagingProject,
  runPreflight,
  validateConfiguration,
  validateFirebaseSecretResources,
}
