import * as admin from 'firebase-admin'

export interface PilotFlags {
  pilotEnabled: boolean
  whatsappEnabled: boolean
  outboundEnabled: boolean
  automaticRepliesEnabled: boolean
  aiRepliesEnabled: boolean
}

export const DISABLED_PILOT_FLAGS: PilotFlags = {
  pilotEnabled: false,
  whatsappEnabled: false,
  outboundEnabled: false,
  automaticRepliesEnabled: false,
  aiRepliesEnabled: false
}

export async function getPilotFlags(companyId: string): Promise<PilotFlags> {
  const snapshot = await admin.firestore().collection('companies').doc(companyId).collection('pilot').doc('config').get()
  const data = snapshot.data() ?? {}
  return {
    pilotEnabled: data.pilotEnabled === true,
    whatsappEnabled: data.whatsappEnabled === true,
    outboundEnabled: data.outboundEnabled === true,
    automaticRepliesEnabled: data.automaticRepliesEnabled === true,
    aiRepliesEnabled: data.aiRepliesEnabled === true
  }
}

export function canSendOutbound(flags: PilotFlags): boolean {
  return flags.pilotEnabled && flags.whatsappEnabled && flags.outboundEnabled
}

export function canSendDeterministicReply(flags: PilotFlags): boolean {
  return canSendOutbound(flags) && flags.automaticRepliesEnabled
}

export function sanitizeText(value: unknown, maximumLength = 2000): string {
  if (typeof value !== 'string') return ''
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maximumLength)
}

export function safeProviderFailure(error: unknown): { code: string; status?: number } {
  const candidate = error as { code?: unknown; response?: { status?: unknown; data?: { error?: { code?: unknown } } } }
  const metaCode = candidate?.response?.data?.error?.code
  const code = typeof metaCode === 'number'
    ? `META_${metaCode}`
    : typeof candidate?.code === 'string'
      ? candidate.code.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80)
      : 'PROVIDER_REQUEST_FAILED'
  return {
    code,
    ...(typeof candidate?.response?.status === 'number' ? { status: candidate.response.status } : {})
  }
}
