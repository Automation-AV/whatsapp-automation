import {
  createHash,
  randomBytes,
} from 'node:crypto'

import { HttpError, type CallerContext } from './auth'
import type {
  MetaEmbeddedSignupClient,
  MetaTokenInspection,
} from './metaEmbeddedSignup'

export const EMBEDDED_SIGNUP_SESSION_TTL_MS = 10 * 60 * 1_000
export const EMBEDDED_SIGNUP_RATE_LIMIT = 5
export const EMBEDDED_SIGNUP_RATE_WINDOW_MS = 10 * 60 * 1_000

export const REQUIRED_EMBEDDED_SIGNUP_PERMISSIONS = [
  'business_management',
  'whatsapp_business_management',
  'whatsapp_business_messaging',
] as const

const OPAQUE_VALUE_PATTERN = /^[A-Za-z0-9_-]{43}$/
const META_ID_PATTERN = /^\d{5,32}$/
const COMPANY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/
const PERMISSION_PATTERN = /^[a-z][a-z0-9_]{0,99}$/

export interface EmbeddedSignupSessionStore {
  companyExists(companyId: string): Promise<boolean>
  createSession(input: {
    stateHash: string
    nonceHash: string
    uid: string
    companyId: string
    mode: 'coexistence'
    appId: string
    configId: string
    graphApiVersion: string
    createdAtMs: number
    expiresAtMs: number
    rateLimit: number
    rateWindowMs: number
  }): Promise<'created' | 'rate_limited' | 'collision'>
  claimSession(input: {
    stateHash: string
    nonceHash: string
    attemptHash: string
    uid: string
    companyId: string
    mode: 'coexistence'
    nowMs: number
  }): Promise<
    | 'claimed'
    | 'invalid'
    | 'invalid_nonce'
    | 'expired'
    | 'used'
  >
  completeSession(input: {
    stateHash: string
    attemptHash: string
    uid: string
    companyId: string
    tokenSecretRef: string
    wabaId: string
    phoneNumberId: string
    permissions: string[]
    tokenExpiresAtMs: number
    completedAtMs: number
  }): Promise<boolean>
  failSession(input: {
    stateHash: string
    attemptHash: string
    failureCode: string
    failedAtMs: number
  }): Promise<void>
}

export interface EmbeddedSignupTokenStore {
  addAccessTokenVersion(
    companyId: string,
    accessToken: string,
  ): Promise<string>
}

export interface EmbeddedSignupConfiguration {
  appId: string
  configId: string
  graphApiVersion: string
}

export class EmbeddedSignupError extends HttpError {
  constructor(
    status: number,
    readonly code: string,
    message: string,
  ) {
    super(status, message)
    this.name = 'EmbeddedSignupError'
  }
}

export class EmbeddedSignupService {
  private readonly now: () => number
  private readonly createOpaqueValue: () => string

  constructor(
    private readonly configuration: EmbeddedSignupConfiguration,
    private readonly sessions: EmbeddedSignupSessionStore,
    private readonly metaClient: MetaEmbeddedSignupClient,
    private readonly tokenStore: EmbeddedSignupTokenStore,
    options: {
      now?: () => number
      createOpaqueValue?: () => string
    } = {},
  ) {
    validatePublicConfiguration(configuration)
    this.now = options.now || Date.now
    this.createOpaqueValue = options.createOpaqueValue
      || (() => randomBytes(32).toString('base64url'))
  }

  async start(
    caller: CallerContext,
    input: unknown,
  ): Promise<{
    appId: string
    configId: string
    graphApiVersion: string
    state: string
    nonce: string
    expiresAt: string
  }> {
    const request = startRequest(input)
    authorizeCompany(caller, request.companyId)
    if (request.mode !== 'coexistence') throw invalidMode()
    if (!(await this.sessions.companyExists(request.companyId))) {
      throw new EmbeddedSignupError(404, 'COMPANY_NOT_FOUND', 'Company not found')
    }

    const createdAtMs = this.now()
    const expiresAtMs = createdAtMs + EMBEDDED_SIGNUP_SESSION_TTL_MS
    const state = this.createSecureOpaqueValue()
    const nonce = this.createSecureOpaqueValue()
    const result = await this.sessions.createSession({
      stateHash: hashOpaqueValue(state),
      nonceHash: hashOpaqueValue(nonce),
      uid: caller.uid,
      companyId: request.companyId,
      mode: 'coexistence',
      appId: this.configuration.appId,
      configId: this.configuration.configId,
      graphApiVersion: this.configuration.graphApiVersion,
      createdAtMs,
      expiresAtMs,
      rateLimit: EMBEDDED_SIGNUP_RATE_LIMIT,
      rateWindowMs: EMBEDDED_SIGNUP_RATE_WINDOW_MS,
    })
    if (result === 'rate_limited') {
      throw new EmbeddedSignupError(
        429,
        'RATE_LIMITED',
        'Too many Embedded Signup attempts',
      )
    }
    if (result !== 'created') {
      throw new EmbeddedSignupError(
        503,
        'SESSION_CREATION_FAILED',
        'Unable to start Embedded Signup',
      )
    }

    return {
      appId: this.configuration.appId,
      configId: this.configuration.configId,
      graphApiVersion: this.configuration.graphApiVersion,
      state,
      nonce,
      expiresAt: new Date(expiresAtMs).toISOString(),
    }
  }

  async complete(
    caller: CallerContext,
    input: unknown,
  ): Promise<{
    mode: 'coexistence'
    connectionStatus: 'connected'
    wabaIdMasked: string
    phoneNumberIdMasked: string
    tokenExpiresAt: string
    lastValidatedAt: string
  }> {
    const request = completeRequest(input)
    authorizeCompany(caller, request.companyId)
    if (request.mode !== 'coexistence') throw invalidMode()

    const nowMs = this.now()
    const stateHash = hashOpaqueValue(request.state)
    const attempt = this.createSecureOpaqueValue()
    const attemptHash = hashOpaqueValue(attempt)
    const claim = await this.sessions.claimSession({
      stateHash,
      nonceHash: hashOpaqueValue(request.nonce),
      attemptHash,
      uid: caller.uid,
      companyId: request.companyId,
      mode: 'coexistence',
      nowMs,
    })
    if (claim === 'invalid') throw invalidState()
    if (claim === 'invalid_nonce') {
      throw new EmbeddedSignupError(400, 'INVALID_NONCE', 'Invalid signup nonce')
    }
    if (claim === 'expired') {
      throw new EmbeddedSignupError(410, 'STATE_EXPIRED', 'Signup state expired')
    }
    if (claim === 'used') {
      throw new EmbeddedSignupError(409, 'STATE_ALREADY_USED', 'Signup state already used')
    }

    try {
      const exchange = await this.exchangeCode(request.authorizationCode)
      const inspection = await this.inspectToken(exchange.accessToken)
      const permissions = validateTokenInspection(
        inspection,
        this.configuration.appId,
        request.sessionInfo.wabaId,
        nowMs,
      )
      const tokenExpiresAtMs = Math.min(
        exchange.expiresAtMs,
        inspection.expiresAtMs,
        inspection.dataAccessExpiresAtMs ?? Number.MAX_SAFE_INTEGER,
      )
      if (!Number.isFinite(tokenExpiresAtMs) || tokenExpiresAtMs <= nowMs) {
        throw new EmbeddedSignupError(
          400,
          'TOKEN_EXPIRED',
          'Meta access token is expired',
        )
      }

      const assets = await this.validateAssets(
        exchange.accessToken,
        request.sessionInfo.wabaId,
        request.sessionInfo.phoneNumberId,
      )
      validateAssets(
        assets,
        request.sessionInfo.wabaId,
        request.sessionInfo.phoneNumberId,
      )

      let tokenSecretRef: string
      try {
        tokenSecretRef = await this.tokenStore.addAccessTokenVersion(
          request.companyId,
          exchange.accessToken,
        )
      } catch {
        throw new EmbeddedSignupError(
          502,
          'TOKEN_STORAGE_FAILED',
          'Unable to store WhatsApp credential',
        )
      }
      if (!tokenSecretRef || tokenSecretRef.length > 512) {
        throw new EmbeddedSignupError(
          502,
          'TOKEN_STORAGE_FAILED',
          'Unable to store WhatsApp credential',
        )
      }

      const completed = await this.sessions.completeSession({
        stateHash,
        attemptHash,
        uid: caller.uid,
        companyId: request.companyId,
        tokenSecretRef,
        wabaId: request.sessionInfo.wabaId,
        phoneNumberId: assets.phoneNumberId,
        permissions,
        tokenExpiresAtMs,
        completedAtMs: nowMs,
      })
      if (!completed) {
        throw new EmbeddedSignupError(
          409,
          'STATE_ALREADY_USED',
          'Signup state already used',
        )
      }

      const completedAt = new Date(nowMs).toISOString()
      return {
        mode: 'coexistence',
        connectionStatus: 'connected',
        wabaIdMasked: maskIdentifier(request.sessionInfo.wabaId),
        phoneNumberIdMasked: maskIdentifier(assets.phoneNumberId),
        tokenExpiresAt: new Date(tokenExpiresAtMs).toISOString(),
        lastValidatedAt: completedAt,
      }
    } catch (error) {
      await this.failClaimedSession(
        stateHash,
        attemptHash,
        error,
        nowMs,
      )
      throw sanitizeCompletionError(error)
    }
  }

  private createSecureOpaqueValue(): string {
    const value = this.createOpaqueValue()
    if (!OPAQUE_VALUE_PATTERN.test(value)) {
      throw new EmbeddedSignupError(
        500,
        'SECURE_RANDOM_FAILED',
        'Unable to initialize Embedded Signup',
      )
    }
    return value
  }

  private async exchangeCode(authorizationCode: string) {
    try {
      const result = await this.metaClient.exchangeCode(authorizationCode)
      if (!result.accessToken || result.accessToken.length > 8_192) throw new Error()
      return result
    } catch {
      throw new EmbeddedSignupError(
        502,
        'CODE_EXCHANGE_FAILED',
        'Meta authorization code exchange failed',
      )
    }
  }

  private async inspectToken(accessToken: string) {
    try {
      return await this.metaClient.inspectAccessToken(accessToken)
    } catch {
      throw new EmbeddedSignupError(
        502,
        'TOKEN_VALIDATION_FAILED',
        'Meta token validation failed',
      )
    }
  }

  private async validateAssets(
    accessToken: string,
    wabaId: string,
    phoneNumberId?: string,
  ) {
    try {
      return await this.metaClient.validateAssets(
        accessToken,
        wabaId,
        phoneNumberId,
      )
    } catch {
      throw new EmbeddedSignupError(
        502,
        'ASSET_VALIDATION_FAILED',
        'Meta asset validation failed',
      )
    }
  }

  private async failClaimedSession(
    stateHash: string,
    attemptHash: string,
    error: unknown,
    failedAtMs: number,
  ) {
    try {
      await this.sessions.failSession({
        stateHash,
        attemptHash,
        failureCode: error instanceof EmbeddedSignupError
          ? error.code
          : 'INTERNAL_ERROR',
        failedAtMs,
      })
    } catch {
      // The original sanitized error remains authoritative.
    }
  }
}

function startRequest(value: unknown): {
  companyId: string
  mode: string
} {
  const request = asRecord(value)
  const companyId = validCompanyId(request.companyId)
  const mode = optionalString(request.mode)
  if (!mode) throw invalidRequest()
  return { companyId, mode }
}

function completeRequest(value: unknown): {
  companyId: string
  mode: string
  state: string
  nonce: string
  authorizationCode: string
  sessionInfo: {wabaId: string; phoneNumberId?: string}
} {
  const request = asRecord(value)
  const sessionInfo = asRecord(request.sessionInfo)
  const state = opaqueValue(request.state, 'INVALID_STATE')
  const nonce = opaqueValue(request.nonce, 'INVALID_NONCE')
  const authorizationCode = sensitiveInput(request.authorizationCode)
  const wabaId = metaId(
    consistentValue(sessionInfo.wabaId, sessionInfo.waba_id),
    'INVALID_WABA_ID',
  )
  const suppliedPhoneNumberId = consistentValue(
    sessionInfo.phoneNumberId,
    sessionInfo.phone_number_id,
  )
  const phoneNumberId = suppliedPhoneNumberId === undefined
    ? undefined
    : metaId(suppliedPhoneNumberId, 'INVALID_PHONE_NUMBER_ID')
  return {
    companyId: validCompanyId(request.companyId),
    mode: optionalString(request.mode) || '',
    state,
    nonce,
    authorizationCode,
    sessionInfo: { wabaId, phoneNumberId },
  }
}

function validateTokenInspection(
  inspection: MetaTokenInspection,
  expectedAppId: string,
  wabaId: string,
  nowMs: number,
): string[] {
  if (!inspection.isValid || inspection.expiresAtMs <= nowMs) {
    throw new EmbeddedSignupError(
      400,
      'TOKEN_INVALID',
      'Meta access token is invalid',
    )
  }
  if (inspection.appId !== expectedAppId) {
    throw new EmbeddedSignupError(
      400,
      'APP_ID_MISMATCH',
      'Meta App ID does not match',
    )
  }
  const permissions = Array.from(new Set(inspection.permissions)).filter(
    (permission) => PERMISSION_PATTERN.test(permission),
  )
  if (REQUIRED_EMBEDDED_SIGNUP_PERMISSIONS.some(
    (permission) => !permissions.includes(permission),
  )) {
    throw new EmbeddedSignupError(
      400,
      'INSUFFICIENT_PERMISSIONS',
      'Meta permissions are insufficient',
    )
  }
  const wabaScope = inspection.granularScopes.find(
    (scope) => scope.permission === 'whatsapp_business_management',
  )
  if (!wabaScope || !wabaScope.targetIds.includes(wabaId)) {
    throw new EmbeddedSignupError(
      400,
      'WABA_NOT_AUTHORIZED',
      'WhatsApp Business Account is not authorized',
    )
  }
  return permissions.sort()
}

function validateAssets(
  assets: {
    wabaId: string
    phoneNumberId: string
    phoneBelongsToWaba: boolean
  },
  expectedWabaId: string,
  expectedPhoneNumberId?: string,
): void {
  if (assets.wabaId !== expectedWabaId) {
    throw new EmbeddedSignupError(
      400,
      'INVALID_WABA_ID',
      'WhatsApp Business Account validation failed',
    )
  }
  if (
    !META_ID_PATTERN.test(assets.phoneNumberId)
    || (expectedPhoneNumberId !== undefined
      && assets.phoneNumberId !== expectedPhoneNumberId)
    || !assets.phoneBelongsToWaba
  ) {
    throw new EmbeddedSignupError(
      400,
      'INVALID_PHONE_NUMBER_ID',
      'WhatsApp phone number validation failed',
    )
  }
}

function sanitizeCompletionError(error: unknown): EmbeddedSignupError {
  return error instanceof EmbeddedSignupError
    ? error
    : new EmbeddedSignupError(
      500,
      'INTERNAL_ERROR',
      'Unable to complete Embedded Signup',
    )
}

function validatePublicConfiguration(
  configuration: EmbeddedSignupConfiguration,
): void {
  if (
    !META_ID_PATTERN.test(configuration.appId)
    || !META_ID_PATTERN.test(configuration.configId)
    || !/^v\d{1,2}\.\d{1,2}$/.test(configuration.graphApiVersion)
  ) {
    throw new EmbeddedSignupError(
      500,
      'INVALID_CONFIGURATION',
      'Embedded Signup is not configured',
    )
  }
}

function authorizeCompany(caller: CallerContext, companyId: string): void {
  if (caller.companyId !== companyId) {
    throw new EmbeddedSignupError(
      403,
      'CROSS_TENANT_ACCESS',
      'Cross-tenant access denied',
    )
  }
}

function validCompanyId(value: unknown): string {
  if (typeof value !== 'string' || !COMPANY_ID_PATTERN.test(value)) {
    throw invalidRequest()
  }
  return value
}

function opaqueValue(value: unknown, code: string): string {
  if (typeof value !== 'string' || !OPAQUE_VALUE_PATTERN.test(value)) {
    throw new EmbeddedSignupError(400, code, 'Invalid signup session')
  }
  return value
}

function sensitiveInput(value: unknown): string {
  if (
    typeof value !== 'string'
    || !value
    || value.length > 4_096
    || value.trim() !== value
    || /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new EmbeddedSignupError(
      400,
      'INVALID_AUTHORIZATION_CODE',
      'Invalid Meta authorization code',
    )
  }
  return value
}

function metaId(value: unknown, code: string): string {
  if (typeof value !== 'string' || !META_ID_PATTERN.test(value)) {
    throw new EmbeddedSignupError(400, code, 'Invalid Meta asset identifier')
  }
  return value
}

function consistentValue(first: unknown, second: unknown): unknown {
  if (first !== undefined && second !== undefined && first !== second) {
    throw invalidRequest()
  }
  return first === undefined ? second : first
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? value as Record<string, unknown>
    : {}
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function invalidMode(): EmbeddedSignupError {
  return new EmbeddedSignupError(
    400,
    'COEXISTENCE_REQUIRED',
    'Embedded Signup requires coexistence mode',
  )
}

function invalidRequest(): EmbeddedSignupError {
  return new EmbeddedSignupError(400, 'INVALID_REQUEST', 'Invalid request')
}

function invalidState(): EmbeddedSignupError {
  return new EmbeddedSignupError(400, 'INVALID_STATE', 'Invalid signup state')
}

export function hashOpaqueValue(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

function maskIdentifier(value: string): string {
  return `${'•'.repeat(Math.min(8, value.length - 4))}${value.slice(-4)}`
}
