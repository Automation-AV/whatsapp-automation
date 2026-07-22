import axios from 'axios'
import { safeProviderFailure, sanitizeText } from './pilot'

const META_GRAPH_MESSAGES_URL = (phoneNumberId: string) => `https://graph.facebook.com/v23.0/${phoneNumberId}/messages`
const META_REQUEST_TIMEOUT_MS = 10000

export class WhatsAppProviderError extends Error {
  constructor(public readonly failure: { code: string; status?: number }) {
    super(`WhatsApp provider request failed (${failure.code})`)
  }
}

export async function postWhatsAppText(phoneNumberId: string, accessToken: string, to: string, text: string, post = axios.post) {
  try {
    const response = await post(META_GRAPH_MESSAGES_URL(phoneNumberId), {
      messaging_product: 'whatsapp', to, type: 'text', text: { body: sanitizeText(text) }
    }, providerConfig(accessToken))
    return validProviderResponse(response?.data)
  } catch (error) {
    if (error instanceof WhatsAppProviderError) throw error
    throw new WhatsAppProviderError(safeProviderFailure(error))
  }
}

export async function postWhatsAppTemplate(phoneNumberId: string, accessToken: string, to: string, name: string, languageCode: string, components: unknown[] = [], post = axios.post) {
  const safeName = sanitizeText(name, 512)
  const safeLanguage = sanitizeText(languageCode, 35)
  if (!/^[a-z0-9_]+$/.test(safeName) || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(safeLanguage) || !Array.isArray(components)) {
    throw new WhatsAppProviderError({ code: 'INVALID_TEMPLATE_REQUEST' })
  }
  try {
    const response = await post(META_GRAPH_MESSAGES_URL(phoneNumberId), {
      messaging_product: 'whatsapp', to, type: 'template', template: { name: safeName, language: { code: safeLanguage }, components }
    }, providerConfig(accessToken))
    return validProviderResponse(response?.data)
  } catch (error) {
    if (error instanceof WhatsAppProviderError) throw error
    throw new WhatsAppProviderError(safeProviderFailure(error))
  }
}

function providerConfig(accessToken: string) {
  return { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, timeout: META_REQUEST_TIMEOUT_MS }
}

function validProviderResponse(data: unknown): any {
  if (!data || typeof data !== 'object' || !Array.isArray((data as any).messages)) {
    throw new WhatsAppProviderError({ code: 'INVALID_PROVIDER_RESPONSE' })
  }
  return data
}
