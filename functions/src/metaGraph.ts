import { createHmac } from 'node:crypto'

export const DEFAULT_META_GRAPH_API_VERSION = 'v23.0'

export function resolveMetaGraphApiVersion(
  value = process.env.META_GRAPH_API_VERSION,
): string {
  const version = value || DEFAULT_META_GRAPH_API_VERSION
  if (!/^v\d{1,2}\.\d{1,2}$/.test(version)) {
    throw new Error('Invalid Meta Graph API version')
  }
  return version
}

export function metaGraphUrl(
  path: string,
  version = resolveMetaGraphApiVersion(),
): string {
  if (!path || path.startsWith('/') || path.includes('..')) {
    throw new Error('Invalid Meta Graph API path')
  }
  return `https://graph.facebook.com/${version}/${path}`
}

export interface MetaGraphCredentials {
  accessToken: string
  appSecret: string
}

export function createAppSecretProof(credentials: MetaGraphCredentials): string {
  return createHmac('sha256', credentials.appSecret)
    .update(credentials.accessToken)
    .digest('hex')
}

export function metaGraphRequestConfig(credentials: MetaGraphCredentials, contentType = 'application/json') {
  return {
    headers: {
      Authorization: `Bearer ${credentials.accessToken}`,
      'Content-Type': contentType
    },
    params: { appsecret_proof: createAppSecretProof(credentials) }
  }
}
