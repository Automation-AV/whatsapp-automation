import * as admin from 'firebase-admin'

export const ROLES = ['owner', 'admin', 'manager', 'agent', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export interface CallerContext {
  uid: string
  companyId: string
  role: Role
}

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
  }
}

export function getBearerToken(req: any): string {
  const authHeader = req.headers.authorization || req.headers.Authorization
  if (!authHeader || typeof authHeader !== 'string') {
    throw new HttpError(401, 'Authentication required')
  }

  const parts = authHeader.split(' ')
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    throw new HttpError(401, 'Authentication required')
  }

  return parts[1]
}

export async function verifyFirebaseToken(req: any, verifier = (token: string) => admin.auth().verifyIdToken(token)) {
  const token = getBearerToken(req)
  try {
    return await verifier(token)
  } catch {
    throw new HttpError(401, 'Invalid authentication token')
  }
}

export function authorizeProfile(uid: string, profile: { companyId?: unknown; role?: unknown }, requestedCompanyId: unknown, allowedRoles: readonly Role[]): CallerContext {
  if (typeof profile.companyId !== 'string' || !ROLES.includes(profile.role as Role)) throw new HttpError(403, 'Invalid caller profile')
  if (requestedCompanyId !== undefined && requestedCompanyId !== profile.companyId) throw new HttpError(403, 'Cross-tenant access denied')
  if (!allowedRoles.includes(profile.role as Role)) throw new HttpError(403, 'Insufficient permissions')
  return { uid, companyId: profile.companyId, role: profile.role as Role }
}

export async function getCallerContext(req: any, allowedRoles: readonly Role[]): Promise<CallerContext> {
  const decodedToken = await verifyFirebaseToken(req)
  const profileSnapshot = await admin.firestore().collection('users').doc(decodedToken.uid).get()
  if (!profileSnapshot.exists) throw new HttpError(403, 'Onboarding required')

  const profile = profileSnapshot.data() as { companyId?: unknown; role?: unknown }
  return authorizeProfile(decodedToken.uid, profile, req.body?.companyId, allowedRoles)
}

export function sendHttpError(res: any, error: unknown, operation: string) {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  console.error(`${operation} failed`, error)
  res.status(500).json({ error: 'Internal server error' })
}
