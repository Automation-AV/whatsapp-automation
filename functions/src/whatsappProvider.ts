import axios from 'axios'
import { safeProviderFailure, sanitizeText } from './pilot'

export class WhatsAppProviderError extends Error {
  constructor(public readonly failure: { code: string; status?: number }) {
    super(`WhatsApp provider request failed (${failure.code})`)
  }
}

export async function postWhatsAppText(phoneNumberId: string, accessToken: string, to: string, text: string, post = axios.post) {
  try {
    const response = await post(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      messaging_product: 'whatsapp', to, type: 'text', text: { body: sanitizeText(text) }
    }, { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' } })
    return response.data
  } catch (error) {
    throw new WhatsAppProviderError(safeProviderFailure(error))
  }
}
