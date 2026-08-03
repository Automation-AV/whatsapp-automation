import {
  getCallerContext,
  HttpError,
  type CallerContext,
} from './auth'
import {
  EmbeddedSignupError,
  EmbeddedSignupService,
} from './embeddedSignup'
import { FirestoreEmbeddedSignupSessionStore } from './embeddedSignupFirestore'
import {
  handleCors,
  regionalFunctions,
  regionalFunctionsWithEmbeddedSignupSecret,
} from './firebaseRuntime'
import {
  resolveMetaGraphApiVersion,
} from './metaGraph'
import { AxiosMetaEmbeddedSignupClient } from './metaEmbeddedSignup'
import { getWhatsAppSecretManagerAdapter } from './secretManager'

const EMBEDDED_SIGNUP_ROLES = ['owner', 'admin'] as const

interface EmbeddedSignupFunctionDependencies {
  resolveCaller?: (
    req: any,
    roles: typeof EMBEDDED_SIGNUP_ROLES,
  ) => Promise<CallerContext>
  getService?: () => EmbeddedSignupService
}

export async function startWhatsAppEmbeddedSignupHandler(
  req: any,
  res: any,
  dependencies: EmbeddedSignupFunctionDependencies = {},
): Promise<void> {
  if (handleCors(req, res)) return
  if (!requirePost(req, res)) return
  try {
    const caller = await (dependencies.resolveCaller || getCallerContext)(
      req,
      EMBEDDED_SIGNUP_ROLES,
    )
    const result = await (dependencies.getService || defaultStartService)()
      .start(caller, req.body)
    res.status(201).json(result)
  } catch (error) {
    sendEmbeddedSignupError(res, error)
  }
}

export async function completeWhatsAppEmbeddedSignupHandler(
  req: any,
  res: any,
  dependencies: EmbeddedSignupFunctionDependencies = {},
): Promise<void> {
  if (handleCors(req, res)) return
  if (!requirePost(req, res)) return
  try {
    const caller = await (dependencies.resolveCaller || getCallerContext)(
      req,
      EMBEDDED_SIGNUP_ROLES,
    )
    const result = await (dependencies.getService || defaultService)()
      .complete(caller, req.body)
    res.status(200).json(result)
  } catch (error) {
    sendEmbeddedSignupError(res, error)
  }
}

export const startWhatsAppEmbeddedSignup =
  regionalFunctions.https.onRequest(startWhatsAppEmbeddedSignupHandler)

export const completeWhatsAppEmbeddedSignup =
  regionalFunctionsWithEmbeddedSignupSecret.https.onRequest(
    completeWhatsAppEmbeddedSignupHandler,
  )

function defaultService(): EmbeddedSignupService {
  const configuration = publicConfiguration()
  const appSecret = configuredSecret(process.env.META_APP_SECRET)
  return new EmbeddedSignupService(
    configuration,
    new FirestoreEmbeddedSignupSessionStore(),
    new AxiosMetaEmbeddedSignupClient({
      ...configuration,
      appSecret,
    }),
    getWhatsAppSecretManagerAdapter(),
  )
}

function defaultStartService(): EmbeddedSignupService {
  return new EmbeddedSignupService(
    publicConfiguration(),
    new FirestoreEmbeddedSignupSessionStore(),
    {
      async exchangeCode() { throw configurationError() },
      async inspectAccessToken() { throw configurationError() },
      async validateAssets() { throw configurationError() },
    },
    {
      async addAccessTokenVersion() { throw configurationError() },
    },
  )
}

function publicConfiguration() {
  const appId = configuredMetaId(process.env.META_APP_ID)
  const configId = configuredMetaId(
    process.env.META_EMBEDDED_SIGNUP_CONFIG_ID,
  )
  let graphApiVersion: string
  try {
    graphApiVersion = resolveMetaGraphApiVersion()
  } catch {
    throw configurationError()
  }
  return { appId, configId, graphApiVersion }
}

function requirePost(req: any, res: any): boolean {
  if (req.method === 'POST') return true
  res.setHeader('Allow', 'POST, OPTIONS')
  res.status(405).json({ error: 'Method not allowed' })
  return false
}

function configuredMetaId(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{5,32}$/.test(value)) {
    throw configurationError()
  }
  return value
}

function configuredSecret(value: unknown): string {
  if (
    typeof value !== 'string'
    || !value
    || value.length > 8_192
    || value.trim() !== value
  ) {
    throw configurationError()
  }
  return value
}

function configurationError(): EmbeddedSignupError {
  return new EmbeddedSignupError(
    500,
    'INVALID_CONFIGURATION',
    'Embedded Signup is not configured',
  )
}

function sendEmbeddedSignupError(res: any, error: unknown): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  // Never log raw exceptions: provider errors can retain request credentials.
  res.status(500).json({ error: 'Internal server error' })
}
