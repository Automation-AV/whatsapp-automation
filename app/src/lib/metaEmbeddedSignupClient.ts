export const META_SDK_SCRIPT_ID = 'meta-jssdk'
export const META_SDK_URL = 'https://connect.facebook.net/en_US/sdk.js'
export const META_EMBEDDED_SIGNUP_ORIGINS = new Set([
  'https://www.facebook.com',
  'https://web.facebook.com',
])

export const META_EMBEDDED_SIGNUP_FEATURE_TYPE =
  'whatsapp_business_app_onboarding'

const META_ID_PATTERN = /^\d{5,32}$/
const OPAQUE_VALUE_PATTERN = /^[A-Za-z0-9_-]{43}$/
const GRAPH_VERSION_PATTERN = /^v\d{1,2}\.\d{1,2}$/
const MAX_MESSAGE_LENGTH = 4_096
const DEFAULT_META_TIMEOUT_MS = 2 * 60 * 1_000

export interface MetaEmbeddedSignupConfiguration {
  appId: string
  configId: string
  graphApiVersion: string
  state: string
  nonce: string
}

export interface MetaEmbeddedSignupResult {
  authorizationCode: string
  sessionInfo: {
    wabaId: string
    phoneNumberId?: string
  }
}

interface FacebookSdk {
  init(options: {
    appId: string
    cookie: boolean
    xfbml: boolean
    version: string
  }): void
  login(
    callback: (response: unknown) => void,
    options: Record<string, unknown>,
  ): void
}

interface MetaBrowserWindow {
  FB?: FacebookSdk
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent) => void,
  ): void
  removeEventListener(
    type: 'message',
    listener: (event: MessageEvent) => void,
  ): void
}

interface MetaScriptElement {
  id: string
  src: string
  async: boolean
  defer: boolean
  crossOrigin: string | null
  addEventListener(type: 'load' | 'error', listener: () => void): void
  removeEventListener(type: 'load' | 'error', listener: () => void): void
}

interface MetaDocument {
  getElementById(id: string): MetaScriptElement | null
  createElement(tagName: 'script'): MetaScriptElement
  head: { appendChild(script: MetaScriptElement): void }
}

export type ParsedMetaEmbeddedSignupEvent =
  | {
      kind: 'finish'
      wabaId: string
      phoneNumberId?: string
    }
  | { kind: 'cancel' }
  | { kind: 'error' }

export class MetaEmbeddedSignupClientError extends Error {
  readonly code:
    | 'META_SDK_FAILED'
    | 'META_CANCELLED'
    | 'META_TIMEOUT'
    | 'META_INVALID_RESPONSE'

  constructor(
    code:
      | 'META_SDK_FAILED'
      | 'META_CANCELLED'
      | 'META_TIMEOUT'
      | 'META_INVALID_RESPONSE',
  ) {
    super('Meta Embedded Signup could not be completed')
    this.name = 'MetaEmbeddedSignupClientError'
    this.code = code
  }
}

export function createMetaSdkLoader(options: {
  browserWindow: MetaBrowserWindow
  documentObject: MetaDocument
  timeoutMs?: number
  setTimer?: typeof setTimeout
  clearTimer?: typeof clearTimeout
}): () => Promise<FacebookSdk> {
  let loadingPromise: Promise<FacebookSdk> | null = null

  return () => {
    if (options.browserWindow.FB) {
      return Promise.resolve(options.browserWindow.FB)
    }
    if (loadingPromise) return loadingPromise

    loadingPromise = new Promise<FacebookSdk>((resolve, reject) => {
      const setTimer = options.setTimer || setTimeout
      const clearTimer = options.clearTimer || clearTimeout
      let script = options.documentObject.getElementById(META_SDK_SCRIPT_ID)
      let settled = false

      const cleanup = () => {
        clearTimer(timeout)
        script?.removeEventListener('load', handleLoad)
        script?.removeEventListener('error', handleError)
      }
      const fail = () => {
        if (settled) return
        settled = true
        cleanup()
        loadingPromise = null
        reject(new MetaEmbeddedSignupClientError('META_SDK_FAILED'))
      }
      const handleLoad = () => {
        if (settled) return
        const sdk = options.browserWindow.FB
        if (!sdk) {
          fail()
          return
        }
        settled = true
        cleanup()
        resolve(sdk)
      }
      const handleError = () => fail()
      const timeout = setTimer(fail, options.timeoutMs ?? 15_000)

      if (script && script.src !== META_SDK_URL) {
        fail()
        return
      }
      if (!script) {
        script = options.documentObject.createElement('script')
        script.id = META_SDK_SCRIPT_ID
        script.src = META_SDK_URL
        script.async = true
        script.defer = true
        script.crossOrigin = 'anonymous'
      }

      script.addEventListener('load', handleLoad)
      script.addEventListener('error', handleError)

      if (!options.documentObject.getElementById(META_SDK_SCRIPT_ID)) {
        options.documentObject.head.appendChild(script)
      }
    })

    return loadingPromise
  }
}

let officialLoader: (() => Promise<FacebookSdk>) | null = null

export function loadOfficialMetaSdk(): Promise<FacebookSdk> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(
      new MetaEmbeddedSignupClientError('META_SDK_FAILED'),
    )
  }
  if (!officialLoader) {
    officialLoader = createMetaSdkLoader({
      browserWindow: window,
      documentObject: document as unknown as MetaDocument,
    })
  }
  return officialLoader()
}

export function parseMetaEmbeddedSignupMessage(
  origin: string,
  rawData: unknown,
): ParsedMetaEmbeddedSignupEvent | null {
  if (!META_EMBEDDED_SIGNUP_ORIGINS.has(origin)) return null
  if (typeof rawData !== 'string' || rawData.length > MAX_MESSAGE_LENGTH) {
    return null
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawData)
  } catch {
    return null
  }
  if (!isRecord(payload) || payload.type !== 'WA_EMBEDDED_SIGNUP') {
    return null
  }
  if (!isRecord(payload.data)) return null

  if (
    payload.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'
    || (
      payload.event === 'FINISH'
      && payload.data.is_wa_login_user === true
    )
  ) {
    if (!hasOnlyKeys(payload.data, [
      'business_id',
      'waba_id',
      'phone_number_id',
      'is_wa_login_user',
    ])) return null
    const wabaId = metaId(payload.data.waba_id)
    const phoneNumberId = metaId(payload.data.phone_number_id)
    const businessId = payload.data.business_id
    if (!wabaId || (payload.data.phone_number_id !== undefined && !phoneNumberId)) return null
    if (businessId !== undefined && !metaId(businessId)) return null

    return { kind: 'finish', wabaId, ...(phoneNumberId ? { phoneNumberId } : {}) }
  }

  if (payload.event === 'CANCEL') {
    if (!hasOnlyKeys(payload.data, ['current_step'])) return null
    if (
      payload.data.current_step !== undefined
      && !safeMetaText(payload.data.current_step)
    ) return null
    return { kind: 'cancel' }
  }

  if (payload.event === 'ERROR') {
    if (!hasOnlyKeys(payload.data, ['error_message', 'error_id'])) return null
    if (
      payload.data.error_message !== undefined
      && !safeMetaText(payload.data.error_message)
    ) return null
    if (
      payload.data.error_id !== undefined
      && !safeMetaText(payload.data.error_id)
    ) return null
    return { kind: 'error' }
  }

  return null
}

export async function launchMetaEmbeddedSignup(
  configuration: MetaEmbeddedSignupConfiguration,
  options: {
    signal: AbortSignal
    browserWindow?: MetaBrowserWindow
    loadSdk?: () => Promise<FacebookSdk>
    timeoutMs?: number
    setTimer?: typeof setTimeout
    clearTimer?: typeof clearTimeout
  },
): Promise<MetaEmbeddedSignupResult> {
  validateConfiguration(configuration)
  const browserWindow: MetaBrowserWindow = options.browserWindow
    || window as unknown as MetaBrowserWindow
  const sdk = await (options.loadSdk || loadOfficialMetaSdk)()
  if (options.signal.aborted) {
    throw new MetaEmbeddedSignupClientError('META_CANCELLED')
  }

  sdk.init({
    appId: configuration.appId,
    cookie: false,
    xfbml: false,
    version: configuration.graphApiVersion,
  })

  return new Promise<MetaEmbeddedSignupResult>((resolve, reject) => {
    const setTimer = options.setTimer || setTimeout
    const clearTimer = options.clearTimer || clearTimeout
    let authorizationCode: string | null = null
    let sessionInfo: MetaEmbeddedSignupResult['sessionInfo'] | null = null
    let settled = false

    const cleanup = () => {
      clearTimer(timeout)
      browserWindow.removeEventListener('message', handleMessage)
      options.signal.removeEventListener('abort', handleAbort)
      authorizationCode = null
      sessionInfo = null
    }
    const fail = (code: MetaEmbeddedSignupClientError['code']) => {
      if (settled) return
      settled = true
      cleanup()
      reject(new MetaEmbeddedSignupClientError(code))
    }
    const finishIfReady = () => {
      if (settled || !authorizationCode || !sessionInfo) return
      settled = true
      const result = {
        authorizationCode,
        sessionInfo: { ...sessionInfo },
      }
      cleanup()
      resolve(result)
    }
    const handleAbort = () => fail('META_CANCELLED')
    const handleMessage = (event: MessageEvent) => {
      const parsed = parseMetaEmbeddedSignupMessage(event.origin, event.data)
      if (!parsed) return
      if (parsed.kind === 'cancel') {
        fail('META_CANCELLED')
        return
      }
      if (parsed.kind === 'error') {
        fail('META_INVALID_RESPONSE')
        return
      }
      sessionInfo = {
        wabaId: parsed.wabaId,
        ...(parsed.phoneNumberId ? { phoneNumberId: parsed.phoneNumberId } : {}),
      }
      finishIfReady()
    }
    const timeout = setTimer(
      () => fail('META_TIMEOUT'),
      options.timeoutMs ?? DEFAULT_META_TIMEOUT_MS,
    )

    browserWindow.addEventListener('message', handleMessage)
    options.signal.addEventListener('abort', handleAbort, { once: true })

    try {
      sdk.login((response) => {
        if (settled) return
        const code = authorizationCodeFrom(response)
        if (!code) {
          fail('META_CANCELLED')
          return
        }
        authorizationCode = code
        finishIfReady()
      }, {
        config_id: configuration.configId,
        response_type: 'code',
        override_default_response_type: true,
        state: configuration.state,
        nonce: configuration.nonce,
        scope: [
          'business_management',
          'whatsapp_business_management',
          'whatsapp_business_messaging',
        ].join(','),
        extras: {
          setup: {},
          featureType: META_EMBEDDED_SIGNUP_FEATURE_TYPE,
          sessionInfoVersion: '3',
        },
      })
    } catch {
      fail('META_SDK_FAILED')
    }
  })
}

function validateConfiguration(
  configuration: MetaEmbeddedSignupConfiguration,
): void {
  if (
    !META_ID_PATTERN.test(configuration.appId)
    || !META_ID_PATTERN.test(configuration.configId)
    || !GRAPH_VERSION_PATTERN.test(configuration.graphApiVersion)
    || !OPAQUE_VALUE_PATTERN.test(configuration.state)
    || !OPAQUE_VALUE_PATTERN.test(configuration.nonce)
  ) {
    throw new MetaEmbeddedSignupClientError('META_INVALID_RESPONSE')
  }
}

function authorizationCodeFrom(value: unknown): string | null {
  if (!isRecord(value) || !isRecord(value.authResponse)) return null
  const code = value.authResponse.code
  if (
    typeof code !== 'string'
    || !code
    || code.length > 4_096
    || code.trim() !== code
    || /[\u0000-\u001f\u007f]/.test(code)
  ) return null
  return code
}

function metaId(value: unknown): string | null {
  return typeof value === 'string' && META_ID_PATTERN.test(value)
    ? value
    : null
}

function safeMetaText(value: unknown): boolean {
  return typeof value === 'string'
    && value.length <= 256
    && !/[\u0000-\u001f\u007f]/.test(value)
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: string[],
): boolean {
  return Object.keys(value).every((key) => allowedKeys.includes(key))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}
