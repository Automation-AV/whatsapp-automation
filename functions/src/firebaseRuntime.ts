import * as functions from 'firebase-functions'

export const FUNCTIONS_REGION =
  process.env.FUNCTIONS_REGION || 'europe-west1'

export const regionalFunctions =
  functions.region(FUNCTIONS_REGION)

export const META_SECRET_NAMES = [
  'META_ACCESS_TOKEN',
  'META_APP_SECRET',
  'META_WEBHOOK_VERIFY_TOKEN',
] as const

export const regionalFunctionsWithMetaSecrets =
  regionalFunctions.runWith({
    secrets: [...META_SECRET_NAMES],
  })

export const regionalFunctionsWithEmbeddedSignupSecret =
  regionalFunctions.runWith({
    secrets: ['META_APP_SECRET'],
  })

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://whatsapp-automation-steel.vercel.app',
  'https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app',
]

function getAllowedOrigins(): string[] {
  const configuredOrigins =
    process.env.CORS_ALLOWED_ORIGINS
      ?.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean) ?? []

  return Array.from(
    new Set(
      configuredOrigins.length > 0
        ? configuredOrigins
        : DEFAULT_ALLOWED_ORIGINS,
    ),
  )
}

/**
 * Añade los encabezados CORS necesarios para las funciones HTTP.
 *
 * Devuelve true cuando la petición ya ha sido respondida, por ejemplo,
 * en una petición OPTIONS o cuando el origen no está autorizado.
 */
export function handleCors(
  req: any,
  res: any,
): boolean {
  const origin = req.headers.origin as string | undefined
  const allowedOrigins = getAllowedOrigins()

  res.setHeader('Vary', 'Origin')

  if (origin) {
    if (!allowedOrigins.includes(origin)) {
      res.status(403).json({
        error: 'Origin not allowed',
      })

      return true
    }

    res.setHeader(
      'Access-Control-Allow-Origin',
      origin,
    )

  }

  res.setHeader(
    'Access-Control-Allow-Methods',
    'POST, OPTIONS',
  )

  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type',
  )

  res.setHeader(
    'Access-Control-Max-Age',
    '3600',
  )

  if (req.method === 'OPTIONS') {
    res.status(204).send('')
    return true
  }

  return false
}
