import { postJson } from './apiClient'

const META_ID_PATTERN = /^\d{5,32}$/
const MASKED_META_ID_PATTERN = /^•{1,8}\d{4}$/
const OPAQUE_VALUE_PATTERN = /^[A-Za-z0-9_-]{43}$/
const GRAPH_VERSION_PATTERN = /^v\d{1,2}\.\d{1,2}$/
const COMPANY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/
const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const START_TIMEOUT_MS = 15_000
const COMPLETE_TIMEOUT_MS = 30_000

export interface StartEmbeddedSignupResponse {
  appId: string
  configId: string
  graphApiVersion: string
  state: string
  nonce: string
  expiresAt: string
}

export interface CompleteEmbeddedSignupResponse {
  mode: 'coexistence'
  connectionStatus: 'connected'
  wabaIdMasked: string
  phoneNumberIdMasked: string
  tokenExpiresAt: string
  lastValidatedAt: string
}

export class EmbeddedSignupApiError extends Error {
  constructor(readonly code: 'REQUEST_FAILED' | 'INVALID_RESPONSE') {
    super('Embedded Signup request failed')
    this.name = 'EmbeddedSignupApiError'
  }
}

export async function startWhatsAppEmbeddedSignup(
  companyId: string,
  signal: AbortSignal,
): Promise<StartEmbeddedSignupResponse> {
  if (!COMPANY_ID_PATTERN.test(companyId)) throw invalidResponse()
  const response = await safePost(
    'startWhatsAppEmbeddedSignup',
    { companyId, mode: 'coexistence' },
    signal,
    START_TIMEOUT_MS,
  )
  return validateStartResponse(response)
}

export async function completeWhatsAppEmbeddedSignup(
  input: {
    companyId: string
    state: string
    nonce: string
    authorizationCode: string
    sessionInfo: { wabaId: string; phoneNumberId?: string }
  },
  signal: AbortSignal,
): Promise<CompleteEmbeddedSignupResponse> {
  if (
    !COMPANY_ID_PATTERN.test(input.companyId)
    || !OPAQUE_VALUE_PATTERN.test(input.state)
    || !OPAQUE_VALUE_PATTERN.test(input.nonce)
    || !sensitiveCode(input.authorizationCode)
    || !META_ID_PATTERN.test(input.sessionInfo.wabaId)
    || (input.sessionInfo.phoneNumberId !== undefined
      && !META_ID_PATTERN.test(input.sessionInfo.phoneNumberId))
  ) throw invalidResponse()
  const response = await safePost(
    'completeWhatsAppEmbeddedSignup',
    {
      companyId: input.companyId,
      mode: 'coexistence',
      state: input.state,
      nonce: input.nonce,
      authorizationCode: input.authorizationCode,
      sessionInfo: input.sessionInfo,
    },
    signal,
    COMPLETE_TIMEOUT_MS,
  )
  return validateCompleteResponse(response)
}

export function validateStartResponse(
  value: unknown,
  nowMs = Date.now(),
): StartEmbeddedSignupResponse {
  if (!isRecord(value) || !hasExactKeys(value, [
    'appId',
    'configId',
    'graphApiVersion',
    'state',
    'nonce',
    'expiresAt',
  ])) throw invalidResponse()

  const expiresAtMs = validDate(value.expiresAt)
  if (
    typeof value.appId !== 'string'
    || !META_ID_PATTERN.test(value.appId)
    || typeof value.configId !== 'string'
    || !META_ID_PATTERN.test(value.configId)
    || typeof value.graphApiVersion !== 'string'
    || !GRAPH_VERSION_PATTERN.test(value.graphApiVersion)
    || typeof value.state !== 'string'
    || !OPAQUE_VALUE_PATTERN.test(value.state)
    || typeof value.nonce !== 'string'
    || !OPAQUE_VALUE_PATTERN.test(value.nonce)
    || expiresAtMs === null
    || expiresAtMs <= nowMs
    || expiresAtMs > nowMs + 10 * 60 * 1_000 + 5_000
  ) throw invalidResponse()

  return {
    appId: value.appId,
    configId: value.configId,
    graphApiVersion: value.graphApiVersion,
    state: value.state,
    nonce: value.nonce,
    expiresAt: value.expiresAt as string,
  }
}

export function validateCompleteResponse(
  value: unknown,
): CompleteEmbeddedSignupResponse {
  if (!isRecord(value) || !hasExactKeys(value, [
    'mode',
    'connectionStatus',
    'wabaIdMasked',
    'phoneNumberIdMasked',
    'tokenExpiresAt',
    'lastValidatedAt',
  ])) throw invalidResponse()

  if (
    value.mode !== 'coexistence'
    || value.connectionStatus !== 'connected'
    || typeof value.wabaIdMasked !== 'string'
    || !MASKED_META_ID_PATTERN.test(value.wabaIdMasked)
    || typeof value.phoneNumberIdMasked !== 'string'
    || !MASKED_META_ID_PATTERN.test(value.phoneNumberIdMasked)
    || validDate(value.tokenExpiresAt) === null
    || validDate(value.lastValidatedAt) === null
  ) throw invalidResponse()

  return value as unknown as CompleteEmbeddedSignupResponse
}

async function safePost(
  path: string,
  payload: unknown,
  parentSignal: AbortSignal,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (parentSignal.aborted) controller.abort()
  parentSignal.addEventListener('abort', abort, { once: true })
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await postJson(path, payload, { signal: controller.signal })
  } catch {
    throw new EmbeddedSignupApiError('REQUEST_FAILED')
  } finally {
    clearTimeout(timeout)
    parentSignal.removeEventListener('abort', abort)
  }
}

function validDate(value: unknown): number | null {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return null
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return null
  return new Date(timestamp).toISOString() === value ? timestamp : null
}

function sensitiveCode(value: unknown): boolean {
  return typeof value === 'string'
    && Boolean(value)
    && value.length <= 4_096
    && value.trim() === value
    && !/[\u0000-\u001f\u007f]/.test(value)
}

function hasExactKeys(
  value: Record<string, unknown>,
  expected: string[],
): boolean {
  const keys = Object.keys(value).sort()
  return keys.length === expected.length
    && expected.slice().sort().every((key, index) => keys[index] === key)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function invalidResponse(): EmbeddedSignupApiError {
  return new EmbeddedSignupApiError('INVALID_RESPONSE')
}
