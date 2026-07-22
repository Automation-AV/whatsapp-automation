import { sanitizeText } from './pilot'

export const SUPPORTED_META_MESSAGE_TYPES = ['text', 'image', 'audio', 'document', 'location', 'contacts'] as const

export interface NormalizedMetaMessage {
  type: string
  text: string
  content: Record<string, unknown>
}

export function normalizeMetaMessage(message: any): NormalizedMetaMessage {
  const type = typeof message?.type === 'string' ? message.type : 'unknown'
  switch (type) {
    case 'text':
      return { type, text: sanitizeText(message.text?.body), content: {} }
    case 'image':
    case 'audio': {
      const media = message[type] ?? {}
      return {
        type,
        text: sanitizeText(media.caption),
        content: { mediaId: sanitizeText(media.id, 200), mimeType: sanitizeText(media.mime_type, 100), sha256: sanitizeText(media.sha256, 128) }
      }
    }
    case 'document': {
      const document = message.document ?? {}
      return {
        type,
        text: sanitizeText(document.caption),
        content: {
          mediaId: sanitizeText(document.id, 200), mimeType: sanitizeText(document.mime_type, 100),
          sha256: sanitizeText(document.sha256, 128), filename: sanitizeText(document.filename, 255)
        }
      }
    }
    case 'location':
      return {
        type,
        text: sanitizeText(message.location?.name || message.location?.address),
        content: {
          latitude: finiteNumber(message.location?.latitude), longitude: finiteNumber(message.location?.longitude),
          name: sanitizeText(message.location?.name, 255), address: sanitizeText(message.location?.address, 500)
        }
      }
    case 'contacts': {
      const contacts = Array.isArray(message.contacts) ? message.contacts : []
      return {
        type,
        text: '',
        content: { contactCount: contacts.length, displayNames: contacts.slice(0, 10).map((contact: any) => sanitizeText(contact?.name?.formatted_name, 255)) }
      }
    }
    default:
      return { type, text: '', content: {} }
  }
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
