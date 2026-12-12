import assert from 'node:assert/strict'
import test from 'node:test'

import {
  createMetaSdkLoader,
  launchMetaEmbeddedSignup,
  META_EMBEDDED_SIGNUP_FEATURE_TYPE,
  META_SDK_SCRIPT_ID,
  META_SDK_URL,
  parseMetaEmbeddedSignupMessage,
} from '../src/lib/metaEmbeddedSignupClient.ts'
import {
  maskMetaPublicId,
  validateMetaEnvironmentPreflight,
  validateMetaStartConfigurationMatch,
} from '../src/lib/metaEnvironmentPreflight.ts'
import {
  canManageWhatsAppIntegration,
  WhatsAppEmbeddedSignupFlow,
} from '../src/lib/whatsappEmbeddedSignupFlow.ts'

process.env.NEXT_PUBLIC_META_APP_ID = '1234567890'
process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID = '9876543210'
process.env.NEXT_PUBLIC_META_GRAPH_API_VERSION = 'v23.0'
process.env.NEXT_PUBLIC_APP_BASE_URL = 'http://127.0.0.1:3000'
process.env.NEXT_PUBLIC_WHATSAPP_MODE = 'coexistence'
process.env.NODE_ENV = 'development'

const STATE = 's'.repeat(43)
const NONCE = 'n'.repeat(43)
const NOW = Date.now()

function startData() {
  return {
    appId: '1234567890',
    configId: '9876543210',
    graphApiVersion: 'v23.0',
    state: STATE,
    nonce: NONCE,
    expiresAt: new Date(NOW + 600_000).toISOString(),
  }
}

function metaData() {
  return {
    authorizationCode: 'authorization-code-sensitive',
    sessionInfo: {
      wabaId: '12345678901',
      phoneNumberId: '10987654321',
    },
  }
}

function completeData() {
  return {
    mode: 'coexistence',
    connectionStatus: 'connected',
    wabaIdMasked: '••••••••8901',
    phoneNumberIdMasked: '••••••••4321',
    tokenExpiresAt: new Date(NOW + 300_000).toISOString(),
    lastValidatedAt: new Date(NOW).toISOString(),
  }
}

function successfulDependencies(overrides = {}) {
  return {
    async start() { return startData() },
    async launchMeta() { return metaData() },
    async complete() { return completeData() },
    ...overrides,
  }
}

class FakeScript {
  id = ''
  src = ''
  async = false
  defer = false
  crossOrigin = null
  listeners = new Map()

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener)
  }

  dispatch(type) {
    for (const listener of this.listeners.get(type) || []) listener()
  }
}

function fakeSdkEnvironment() {
  const elements = new Map()
  let appended = 0
  const sdk = { init() {}, login() {} }
  const browserWindow = { FB: undefined }
  const documentObject = {
    getElementById(id) { return elements.get(id) || null },
    createElement() { return new FakeScript() },
    head: {
      appendChild(script) {
        appended += 1
        elements.set(script.id, script)
        queueMicrotask(() => {
          browserWindow.FB = sdk
          script.dispatch('load')
        })
      },
    },
  }
  return {
    browserWindow,
    documentObject,
    sdk,
    appended: () => appended,
    script: () => elements.get(META_SDK_SCRIPT_ID),
  }
}

function fakeMetaWindow() {
  const listeners = new Set()
  let loginCallback = null
  let loginOptions = null
  const browserWindow = {
    addEventListener(type, listener) {
      if (type === 'message') listeners.add(listener)
    },
    removeEventListener(type, listener) {
      if (type === 'message') listeners.delete(listener)
    },
    emit(origin, data) {
      for (const listener of listeners) listener({ origin, data })
    },
  }
  const sdk = {
    init() {},
    login(callback, options) {
      loginCallback = callback
      loginOptions = options
    },
  }
  return {
    browserWindow,
    sdk,
    callback: () => loginCallback,
    options: () => loginOptions,
    listenerCount: () => listeners.size,
  }
}

test('loads the official Meta SDK only once without duplicate scripts', async () => {
  const environment = fakeSdkEnvironment()
  const loader = createMetaSdkLoader(environment)
  const [first, second] = await Promise.all([loader(), loader()])

  assert.equal(first, environment.sdk)
  assert.equal(second, environment.sdk)
  assert.equal(environment.appended(), 1)
  assert.equal(environment.script().src, META_SDK_URL)
})

test('accepts only exact Facebook origins', () => {
  const data = JSON.stringify({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
    data: { waba_id: '12345678901', phone_number_id: '10987654321' },
  })

  assert.deepEqual(
    parseMetaEmbeddedSignupMessage('https://www.facebook.com', data),
    {
      kind: 'finish',
      wabaId: '12345678901',
      phoneNumberId: '10987654321',
    },
  )
  assert.equal(
    parseMetaEmbeddedSignupMessage('https://www.facebook.com.evil.test', data),
    null,
  )
  assert.equal(
    parseMetaEmbeddedSignupMessage('http://www.facebook.com', data),
    null,
  )
})

test('rejects malformed, unexpected and non-coexistence messages', () => {
  const origin = 'https://web.facebook.com'
  assert.equal(parseMetaEmbeddedSignupMessage(origin, 'not-json'), null)
  assert.equal(parseMetaEmbeddedSignupMessage(origin, JSON.stringify({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH',
    data: { waba_id: '12345678901', phone_number_id: '10987654321' },
  })), null)
  assert.equal(parseMetaEmbeddedSignupMessage(origin, JSON.stringify({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
    data: {
      waba_id: '12345678901',
      phone_number_id: '10987654321',
      access_token: 'must-not-be-accepted',
    },
  })), null)
  assert.equal(parseMetaEmbeddedSignupMessage(origin, JSON.stringify({
    type: 'ANOTHER_EVENT',
    event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
    data: { waba_id: '12345678901', phone_number_id: '10987654321' },
  })), null)
})

test('launches only WhatsApp Business App onboarding in Coexistence mode', async () => {
  const environment = fakeMetaWindow()
  const controller = new AbortController()
  const resultPromise = launchMetaEmbeddedSignup(startData(), {
    signal: controller.signal,
    browserWindow: environment.browserWindow,
    loadSdk: async () => environment.sdk,
  })

  await Promise.resolve()
  const options = environment.options()
  assert.equal(options.extras.featureType, META_EMBEDDED_SIGNUP_FEATURE_TYPE)
  assert.equal(options.extras.sessionInfoVersion, '3')
  assert.equal(options.response_type, 'code')
  assert.equal(options.override_default_response_type, true)
  assert.equal(options.scope, 'whatsapp_business_management,whatsapp_business_messaging')

  environment.callback()({
    authResponse: { code: 'authorization-code-sensitive' },
  })
  environment.browserWindow.emit(
    'https://www.facebook.com',
    JSON.stringify({
      type: 'WA_EMBEDDED_SIGNUP',
      event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
      data: { waba_id: '12345678901', phone_number_id: '10987654321' },
    }),
  )

  assert.deepEqual(await resultPromise, metaData())
  assert.equal(environment.listenerCount(), 0)
})

test('cleans the postMessage listener when the user cancels', async () => {
  const environment = fakeMetaWindow()
  const controller = new AbortController()
  const result = launchMetaEmbeddedSignup(startData(), {
    signal: controller.signal,
    browserWindow: environment.browserWindow,
    loadSdk: async () => environment.sdk,
  })

  await Promise.resolve()
  assert.equal(environment.listenerCount(), 1)
  controller.abort()
  await assert.rejects(result, (error) => error.code === 'META_CANCELLED')
  assert.equal(environment.listenerCount(), 0)
})

test('times out safely and removes the postMessage listener', async () => {
  const environment = fakeMetaWindow()
  const controller = new AbortController()
  const result = launchMetaEmbeddedSignup(startData(), {
    signal: controller.signal,
    browserWindow: environment.browserWindow,
    loadSdk: async () => environment.sdk,
    timeoutMs: 1,
  })

  await assert.rejects(result, (error) => error.code === 'META_TIMEOUT')
  assert.equal(environment.listenerCount(), 0)
})

test('prevents a double click from starting a second flow', async () => {
  let starts = 0
  let releaseStart
  const delayedStart = new Promise((resolve) => { releaseStart = resolve })
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async start() {
        starts += 1
        return delayedStart
      },
    }),
  )
  const states = []
  const first = flow.begin((state) => states.push(state))
  const second = flow.begin((state) => states.push(state))

  assert.equal(first, second)
  assert.equal(starts, 1)
  releaseStart(startData())
  assert.equal(await first, 'connected')
  assert.equal(starts, 1)
})

test('reports a sanitized start failure and permits a retry', async () => {
  const states = []
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'admin',
    successfulDependencies({
      async start() { throw new Error('raw backend response') },
    }),
  )

  assert.equal(await flow.begin((state) => states.push(state)), 'error')
  assert.equal(states.at(-1).retryAllowed, true)
  assert.doesNotMatch(JSON.stringify(states), /raw backend response/)
})

test('locks replay after a sanitized complete failure', async () => {
  let starts = 0
  const states = []
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async start() {
        starts += 1
        return startData()
      },
      async complete() { throw new Error('provider-secret-detail') },
    }),
  )

  assert.equal(await flow.begin((state) => states.push(state)), 'error')
  assert.equal(states.at(-1).retryAllowed, false)
  assert.equal(await flow.begin((state) => states.push(state)), 'error')
  assert.equal(starts, 1)
  assert.doesNotMatch(JSON.stringify(states), /provider-secret-detail/)
})

test('rejects unauthorized roles before any backend call', async () => {
  for (const role of ['manager', 'agent', 'viewer']) {
    let calls = 0
    const flow = new WhatsAppEmbeddedSignupFlow(
      'company-a',
      role,
      successfulDependencies({
        async start() {
          calls += 1
          return startData()
        },
      }),
    )
    assert.equal(canManageWhatsAppIntegration(role), false)
    assert.equal(await flow.begin(() => {}), 'error')
    assert.equal(calls, 0)
  }
  assert.equal(canManageWhatsAppIntegration('owner'), true)
  assert.equal(canManageWhatsAppIntegration('admin'), true)
})

test('handles user cancellation without completing', async () => {
  let completeCalls = 0
  let signal
  const states = []
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async launchMeta(_configuration, receivedSignal) {
        signal = receivedSignal
        return new Promise((_resolve, reject) => {
          receivedSignal.addEventListener('abort', () => {
            reject(Object.assign(new Error('cancelled'), {
              code: 'META_CANCELLED',
            }))
          }, { once: true })
        })
      },
      async complete() {
        completeCalls += 1
        return completeData()
      },
    }),
  )
  const result = flow.begin((state) => states.push(state))
  while (!signal) await Promise.resolve()
  flow.cancel()

  assert.equal(await result, 'idle')
  assert.equal(completeCalls, 0)
  assert.equal(states.at(-1).retryAllowed, true)
})

test('reports Meta timeout without sending completion', async () => {
  let completeCalls = 0
  const states = []
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async launchMeta() {
        throw Object.assign(new Error('sensitive timeout'), {
          code: 'META_TIMEOUT',
        })
      },
      async complete() {
        completeCalls += 1
        return completeData()
      },
    }),
  )

  assert.equal(await flow.begin((state) => states.push(state)), 'error')
  assert.equal(completeCalls, 0)
  assert.match(states.at(-1).message, /agotó el tiempo/)
  assert.doesNotMatch(JSON.stringify(states), /sensitive timeout/)
})

test('completes successfully and keeps secrets out of UI state and logs', async () => {
  const start = startData()
  const meta = metaData()
  const states = []
  const logs = []
  const originalError = console.error
  const originalLog = console.log
  console.error = (...values) => logs.push(values.join(' '))
  console.log = (...values) => logs.push(values.join(' '))

  try {
    const flow = new WhatsAppEmbeddedSignupFlow(
      'company-a',
      'owner',
      successfulDependencies({
        async start() { return start },
        async launchMeta() { return meta },
      }),
    )
    assert.equal(await flow.begin((state) => states.push(state)), 'connected')
  } finally {
    console.error = originalError
    console.log = originalLog
  }

  const renderedState = JSON.stringify(states)
  assert.equal(logs.length, 0)
  assert.doesNotMatch(renderedState, /authorization-code-sensitive/)
  assert.doesNotMatch(renderedState, new RegExp(STATE))
  assert.doesNotMatch(renderedState, new RegExp(NONCE))
  assert.doesNotMatch(renderedState, /tokenSecretRef|accessToken|App Secret/i)
  assert.equal(start.state, '')
  assert.equal(start.nonce, '')
  assert.equal(meta.authorizationCode, '')
})

function validPreflightInput(overrides = {}) {
  return {
    appId: '1234567890',
    configId: '9876543210',
    graphApiVersion: 'v23.0',
    appBaseUrl: 'http://127.0.0.1:3000',
    whatsappMode: 'coexistence',
    currentOrigin: 'http://127.0.0.1:3000',
    nodeEnv: 'development',
    ...overrides,
  }
}

test('1. preflight passes with valid public configuration', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput())
  assert.equal(result.ready, true)
  assert.equal(result.checks.every((c) => c.passed), true)
})

test('2. preflight fails when a required variable is missing', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({ appId: undefined }))
  assert.equal(result.ready, false)
  const check = result.checks.find((c) => c.key === 'APP_ID')
  assert.equal(check.passed, false)
})

test('3. preflight fails on empty string value', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({ configId: '' }))
  assert.equal(result.ready, false)
  const check = result.checks.find((c) => c.key === 'CONFIG_ID')
  assert.equal(check.passed, false)
})

test('4. preflight fails on perimeter whitespace', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({ appId: ' 1234567890 ' }))
  assert.equal(result.ready, false)
  const check = result.checks.find((c) => c.key === 'APP_ID')
  assert.equal(check.passed, false)
})

test('5. preflight fails on invalid App ID', () => {
  for (const invalidId of ['1234', '123456789012345678901234567890123', '1e10', '+12345678', '123 456']) {
    const result = validateMetaEnvironmentPreflight(validPreflightInput({ appId: invalidId }))
    assert.equal(result.ready, false)
    const check = result.checks.find((c) => c.key === 'APP_ID')
    assert.equal(check.passed, false)
  }
})

test('6. preflight fails on invalid Config ID', () => {
  for (const invalidId of ['123', '-9876543210', '987 654']) {
    const result = validateMetaEnvironmentPreflight(validPreflightInput({ configId: invalidId }))
    assert.equal(result.ready, false)
    const check = result.checks.find((c) => c.key === 'CONFIG_ID')
    assert.equal(check.passed, false)
  }
})

test('7. accepts exclusively v23.0 and rejects v20.0, v21.0, v22.0 and other versions', () => {
  const validResult = validateMetaEnvironmentPreflight(validPreflightInput({ graphApiVersion: 'v23.0' }))
  assert.equal(validResult.ready, true)

  for (const invalidVersion of ['v20.0', 'v21.0', 'v22.0', 'v1.0', 'v18.0', 'v99.0', '23.0', 'v23']) {
    const result = validateMetaEnvironmentPreflight(validPreflightInput({ graphApiVersion: invalidVersion }))
    assert.equal(result.ready, false)
    const check = result.checks.find((c) => c.key === 'GRAPH_API_VERSION')
    assert.equal(check.passed, false)
  }
})

test('8. preflight rejects HTTP base URL in production', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({
    appBaseUrl: 'http://app.example.com',
    currentOrigin: 'http://app.example.com',
    nodeEnv: 'production',
  }))
  assert.equal(result.ready, false)
  const check = result.checks.find((c) => c.key === 'APP_BASE_URL')
  assert.equal(check.passed, false)
})

test('9. preflight rejects localhost in production', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({
    appBaseUrl: 'https://localhost:3000',
    currentOrigin: 'https://localhost:3000',
    nodeEnv: 'production',
  }))
  assert.equal(result.ready, false)
  const check = result.checks.find((c) => c.key === 'APP_BASE_URL')
  assert.equal(check.passed, false)
})

test('10. preflight permits localhost in development', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({
    appBaseUrl: 'http://localhost:3000',
    currentOrigin: 'http://localhost:3000',
    nodeEnv: 'development',
  }))
  assert.equal(result.ready, true)
})

test('11. preflight rejects base URL containing path, query, or hash', () => {
  for (const badUrl of [
    'http://127.0.0.1:3000/',
    'http://127.0.0.1:3000/app',
    'http://127.0.0.1:3000?search=1',
    'http://127.0.0.1:3000#section',
  ]) {
    const result = validateMetaEnvironmentPreflight(validPreflightInput({
      appBaseUrl: badUrl,
      currentOrigin: badUrl,
    }))
    assert.equal(result.ready, false)
    const check = result.checks.find((c) => c.key === 'APP_BASE_URL')
    assert.equal(check.passed, false)
  }
})

test('12. preflight fails when window origin differs from configured base URL', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({
    appBaseUrl: 'http://localhost:3000',
    currentOrigin: 'http://127.0.0.1:3000',
  }))
  assert.equal(result.ready, false)
  const check = result.checks.find((c) => c.key === 'ORIGIN_MATCH')
  assert.equal(check.passed, false)
})

test('13. preflight fails when whatsapp mode is not coexistence', () => {
  for (const mode of ['cloud_api', 'legacy', 'migration']) {
    const result = validateMetaEnvironmentPreflight(validPreflightInput({ whatsappMode: mode }))
    assert.equal(result.ready, false)
    const check = result.checks.find((c) => c.key === 'WHATSAPP_MODE')
    assert.equal(check.passed, false)
  }
})

test('14. preflight output provides masked identifiers', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({
    appId: '1234567890',
    configId: '9876543210',
  }))
  assert.equal(result.maskedAppId, '••••••7890')
  assert.equal(result.maskedConfigId, '••••••3210')
  assert.equal(maskMetaPublicId('1234567890'), '••••••7890')
})

test('15. preflight result does not expose secrets', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput())
  const serialized = JSON.stringify(result)
  assert.doesNotMatch(serialized, /appSecret|accessToken|systemUserToken|tokenSecretRef|secretManager|authorizationCode|state|nonce/i)
  assert.doesNotMatch(serialized, /1234567890/)
  assert.doesNotMatch(serialized, /9876543210/)
})

test('16. connect button is ready=false when preflight fails', () => {
  const result = validateMetaEnvironmentPreflight(validPreflightInput({ appId: undefined }))
  assert.equal(result.ready, false)
})

test('17. owner and admin role management permissions are preserved', () => {
  assert.equal(canManageWhatsAppIntegration('owner'), true)
  assert.equal(canManageWhatsAppIntegration('admin'), true)
  assert.equal(canManageWhatsAppIntegration('agent'), false)
})

test('18. begin() performs second validation before calling backend start', async () => {
  let startCalled = false
  const oldAppId = process.env.NEXT_PUBLIC_META_APP_ID
  delete process.env.NEXT_PUBLIC_META_APP_ID
  try {
    const flow = new WhatsAppEmbeddedSignupFlow(
      'company-a',
      'owner',
      successfulDependencies({
        async start() {
          startCalled = true
          return startData()
        },
      }),
    )
    const states = []
    const phase = await flow.begin((state) => states.push(state))
    assert.equal(phase, 'error')
    assert.equal(startCalled, false)
  } finally {
    process.env.NEXT_PUBLIC_META_APP_ID = oldAppId
  }
})

test('19. start is not called when preflight fails', async () => {
  let startCalls = 0
  const oldMode = process.env.NEXT_PUBLIC_WHATSAPP_MODE
  process.env.NEXT_PUBLIC_WHATSAPP_MODE = 'invalid_mode'
  try {
    const flow = new WhatsAppEmbeddedSignupFlow(
      'company-a',
      'owner',
      successfulDependencies({
        async start() {
          startCalls += 1
          return startData()
        },
      }),
    )
    const states = []
    const phase = await flow.begin((state) => states.push(state))
    assert.equal(phase, 'error')
    assert.equal(startCalls, 0)
  } finally {
    process.env.NEXT_PUBLIC_WHATSAPP_MODE = oldMode
  }
})

test('20. Meta SDK is not loaded/launched when start response does not match expected configuration', async () => {
  let launchMetaCalled = false
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async start() {
        return { ...startData(), appId: '999999999999' }
      },
      async launchMeta() {
        launchMetaCalled = true
        return metaData()
      },
    }),
  )
  const states = []
  const phase = await flow.begin((state) => states.push(state))
  assert.equal(phase, 'error')
  assert.equal(launchMetaCalled, false)
})

test('21. current flow remains intact when all validations pass', async () => {
  let startCalled = false
  let launchMetaCalled = false
  let completeCalled = false
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async start() {
        startCalled = true
        return startData()
      },
      async launchMeta() {
        launchMetaCalled = true
        return metaData()
      },
      async complete() {
        completeCalled = true
        return completeData()
      },
    }),
  )
  const states = []
  const phase = await flow.begin((state) => states.push(state))
  assert.equal(phase, 'connected')
  assert.equal(startCalled, true)
  assert.equal(launchMetaCalled, true)
  assert.equal(completeCalled, true)
})

test('22. state and nonce are cleaned up upon backend configuration mismatch', async () => {
  let startDataObj
  const flow = new WhatsAppEmbeddedSignupFlow(
    'company-a',
    'owner',
    successfulDependencies({
      async start() {
        startDataObj = { ...startData(), configId: '999999999999' }
        return startDataObj
      },
    }),
  )
  const states = []
  const phase = await flow.begin((state) => states.push(state))
  assert.equal(phase, 'error')
  assert.equal(startDataObj.state, '')
  assert.equal(startDataObj.nonce, '')
  assert.equal(validateMetaStartConfigurationMatch(startDataObj), false)
})

test('23. executes safely without window object (SSR environment)', () => {
  const oldWindow = global.window
  delete global.window
  try {
    const result = validateMetaEnvironmentPreflight()
    assert.equal(typeof result.ready, 'boolean')
    assert.equal(result.ready, true)
  } finally {
    global.window = oldWindow
  }
})

test('24. reads public configuration from static process.env variables when no input parameter is supplied', () => {
  const result = validateMetaEnvironmentPreflight()
  assert.equal(result.ready, true)
  assert.equal(result.maskedAppId, '••••••7890')
  assert.equal(result.maskedConfigId, '••••••3210')
})

test('accepts the Meta v4 Coexistence event with only waba_id', async () => {
  const environment = fakeMetaWindow()
  const controller = new AbortController()
  const finish = (data) => JSON.stringify({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
    data,
  })
  const waba_id = '12345678901'
  const origin = 'https://www.facebook.com'
  assert.equal(parseMetaEmbeddedSignupMessage(origin, finish({ waba_id, phone_number_id: null })), null)
  const resultPromise = launchMetaEmbeddedSignup(startData(), {
    signal: controller.signal,
    browserWindow: environment.browserWindow,
    loadSdk: async () => environment.sdk,
  })
  await Promise.resolve()
  environment.browserWindow.emit(origin, finish({ waba_id }))
  environment.callback()({ authResponse: { code: 'authorization-code-sensitive' } })
  assert.deepEqual(await resultPromise, {
    authorizationCode: 'authorization-code-sensitive',
    sessionInfo: { wabaId: waba_id },
  })
  assert.equal(environment.listenerCount(), 0)
})
