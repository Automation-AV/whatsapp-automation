import { createHmac, timingSafeEqual } from 'crypto'

export function verifyMetaChallenge(query: any, expectedToken: string | undefined): string | null {
  if (!expectedToken || query?.['hub.mode'] !== 'subscribe' || query?.['hub.verify_token'] !== expectedToken) return null
  const challenge = query?.['hub.challenge']
  return typeof challenge === 'string' ? challenge : null
}

export function isValidMetaSignature(rawBody: Buffer, signature: unknown, appSecret: string | undefined): boolean {
  if (!appSecret || typeof signature !== 'string' || !signature.startsWith('sha256=')) return false
  const supplied = Buffer.from(signature.slice(7), 'hex')
  const expected = Buffer.from(createHmac('sha256', appSecret).update(rawBody).digest('hex'), 'hex')
  return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}

export async function processMessageOnce(messageId: string, claim: (id: string) => Promise<boolean>, process: () => Promise<void>): Promise<boolean> {
  if (!(await claim(messageId))) return false
  await process()
  return true
}
