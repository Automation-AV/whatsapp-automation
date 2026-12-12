import axios from 'axios'
import { URLSearchParams } from 'node:url'

import {
  createAppSecretProof,
  metaGraphUrl,
} from './metaGraph'

export interface MetaTokenInspection {
  appId: string
  isValid: boolean
  expiresAtMs: number
  dataAccessExpiresAtMs: number | null
  permissions: string[]
  granularScopes: Array<{
    permission: string
    targetIds: string[]
  }>
}

export interface MetaAssetValidation {
  wabaId: string
  phoneNumberId: string
  phoneBelongsToWaba: boolean
}

export interface MetaEmbeddedSignupClient {
  exchangeCode(authorizationCode: string): Promise<{
    accessToken: string
    expiresAtMs: number
  }>
  inspectAccessToken(accessToken: string): Promise<MetaTokenInspection>
  validateAssets(
    accessToken: string,
    wabaId: string,
    phoneNumberId?: string,
  ): Promise<MetaAssetValidation>
}

export class MetaEmbeddedSignupClientError extends Error {
  constructor(readonly code: string) {
    super('Meta Embedded Signup request failed')
    this.name = 'MetaEmbeddedSignupClientError'
  }
}

interface MetaEmbeddedSignupClientConfiguration {
  appId: string
  appSecret: string
  graphApiVersion: string
  now?: () => number
}

export class AxiosMetaEmbeddedSignupClient
implements MetaEmbeddedSignupClient {
  private readonly now: () => number

  constructor(
    private readonly configuration: MetaEmbeddedSignupClientConfiguration,
  ) {
    this.now = configuration.now || Date.now
  }

  async exchangeCode(authorizationCode: string): Promise<{
    accessToken: string
    expiresAtMs: number
  }> {
    try {
      const body = new URLSearchParams({
        client_id: this.configuration.appId,
        client_secret: this.configuration.appSecret,
        code: authorizationCode,
      })
      const response = await axios.post(
        metaGraphUrl(
          'oauth/access_token',
          this.configuration.graphApiVersion,
        ),
        body.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 10_000,
        },
      )
      const accessToken = optionalString(response?.data?.access_token)
      const expiresIn = finiteNumber(response?.data?.expires_in)
      if (!accessToken || !expiresIn || expiresIn <= 0) {
        throw new MetaEmbeddedSignupClientError('INVALID_CODE_RESPONSE')
      }
      return {
        accessToken,
        expiresAtMs: this.now() + expiresIn * 1_000,
      }
    } catch (error) {
      if (error instanceof MetaEmbeddedSignupClientError) throw error
      throw new MetaEmbeddedSignupClientError('CODE_EXCHANGE_FAILED')
    }
  }

  async inspectAccessToken(accessToken: string): Promise<MetaTokenInspection> {
    try {
      const response = await axios.get(
        metaGraphUrl('debug_token', this.configuration.graphApiVersion),
        {
          headers: {
            Authorization:
              `Bearer ${this.configuration.appId}|${this.configuration.appSecret}`,
          },
          params: { input_token: accessToken },
          timeout: 10_000,
        },
      )
      const data = response?.data?.data
      const appId = optionalString(data?.app_id)
      const expiresAt = finiteNumber(data?.expires_at)
      if (!appId || !expiresAt) {
        throw new MetaEmbeddedSignupClientError('INVALID_TOKEN_RESPONSE')
      }
      return {
        appId,
        isValid: data?.is_valid === true,
        expiresAtMs: expiresAt * 1_000,
        dataAccessExpiresAtMs:
          finiteNumber(data?.data_access_expires_at) === null
            ? null
            : finiteNumber(data.data_access_expires_at)! * 1_000,
        permissions: stringArray(data?.scopes),
        granularScopes: granularScopes(data?.granular_scopes),
      }
    } catch (error) {
      if (error instanceof MetaEmbeddedSignupClientError) throw error
      throw new MetaEmbeddedSignupClientError('TOKEN_INSPECTION_FAILED')
    }
  }

  async validateAssets(
    accessToken: string,
    wabaId: string,
    phoneNumberId?: string,
  ): Promise<MetaAssetValidation> {
    const requestConfiguration = {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: {
        appsecret_proof: createAppSecretProof({
          accessToken,
          appSecret: this.configuration.appSecret,
        }),
      },
      timeout: 10_000,
    }
    try {
      const [wabaResponse, phonesResponse] = await Promise.all([
        axios.get(
          metaGraphUrl(wabaId, this.configuration.graphApiVersion),
          { ...requestConfiguration, params: {
            ...requestConfiguration.params,
            fields: 'id',
          } },
        ),
        axios.get(
          metaGraphUrl(
            `${wabaId}/phone_numbers`,
            this.configuration.graphApiVersion,
          ),
          { ...requestConfiguration, params: {
            ...requestConfiguration.params,
            fields: 'id',
            limit: 100,
          } },
        ),
      ])
      const resolvedWabaId = optionalString(wabaResponse?.data?.id)
      const listing = phonesResponse?.data
      const entries: unknown[] = Array.isArray(listing?.data) ? listing.data : []
      const phoneIds = entries.map((entry) => {
        const id = (entry as { id?: unknown } | null)?.id
        return typeof id === 'string' && /^\d{5,32}$/.test(id) ? id : null
      })
      // Without a browser-provided ID, never guess from an incomplete or
      // ambiguous account listing.
      const candidate = phoneNumberId ?? (
        phoneIds.length === 1 && listing?.paging?.next == null
          ? phoneIds[0]
          : null
      )
      if (
        resolvedWabaId !== wabaId || !candidate || !phoneIds.includes(candidate)
      ) {
        return {
          wabaId: resolvedWabaId || '',
          phoneNumberId: '',
          phoneBelongsToWaba: false,
        }
      }
      const phoneResponse = await axios.get(
        metaGraphUrl(candidate, this.configuration.graphApiVersion),
        { ...requestConfiguration, params: {
          ...requestConfiguration.params,
          fields: 'id',
        } },
      )
      const resolvedPhoneNumberId = optionalString(phoneResponse?.data?.id)
      return {
        wabaId: resolvedWabaId,
        phoneNumberId: resolvedPhoneNumberId || '',
        phoneBelongsToWaba: resolvedPhoneNumberId === candidate,
      }
    } catch {
      throw new MetaEmbeddedSignupClientError('ASSET_VALIDATION_FAILED')
    }
  }
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : []
}

function granularScopes(value: unknown): MetaTokenInspection['granularScopes'] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    const permission = optionalString(entry?.scope)
    if (!permission) return []
    return [{
      permission,
      targetIds: stringArray(entry?.target_ids),
    }]
  })
}
