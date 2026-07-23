import { createHmac } from 'node:crypto'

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
