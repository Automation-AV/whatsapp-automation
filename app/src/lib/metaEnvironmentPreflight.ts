export interface MetaEnvironmentPreflightInput {
  appId?: string
  configId?: string
  graphApiVersion?: string
  appBaseUrl?: string
  whatsappMode?: string
  currentOrigin?: string
  nodeEnv?: string
}

export type MetaPreflightCheckKey =
  | 'APP_ID'
  | 'CONFIG_ID'
  | 'GRAPH_API_VERSION'
  | 'APP_BASE_URL'
  | 'ORIGIN_MATCH'
  | 'WHATSAPP_MODE'

export interface MetaEnvironmentPreflightCheck {
  key: MetaPreflightCheckKey
  label: string
  passed: boolean
  message: string
  valueMasked?: string
}

export interface MetaEnvironmentPreflightResult {
  ready: boolean
  checks: MetaEnvironmentPreflightCheck[]
  maskedAppId: string
  maskedConfigId: string
  maskedGraphApiVersion: string
  maskedOrigin: string
  message: string
}

const META_ID_REGEX = /^\d{5,32}$/
const GRAPH_VERSION_REGEX = /^v\d{1,2}\.\d{1,2}$/
const ALLOWED_GRAPH_API_VERSIONS = new Set([
  'v23.0',
])

export function maskMetaPublicId(value: string | undefined | null): string {
  if (!value || typeof value !== 'string') return '••••'
  const trimmed = value.trim()
  if (trimmed.length === 0) return '••••'
  if (trimmed.length <= 4) return '•'.repeat(trimmed.length)
  return `${'•'.repeat(trimmed.length - 4)}${trimmed.slice(-4)}`
}

export function validateMetaEnvironmentPreflight(
  input?: MetaEnvironmentPreflightInput,
): MetaEnvironmentPreflightResult {
  const appId = input && 'appId' in input ? input.appId : process.env.NEXT_PUBLIC_META_APP_ID
  const configId = input && 'configId' in input ? input.configId : process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID
  const graphApiVersion = input && 'graphApiVersion' in input ? input.graphApiVersion : process.env.NEXT_PUBLIC_META_GRAPH_API_VERSION
  const appBaseUrl = input && 'appBaseUrl' in input ? input.appBaseUrl : process.env.NEXT_PUBLIC_APP_BASE_URL
  const whatsappMode = input && 'whatsappMode' in input ? input.whatsappMode : process.env.NEXT_PUBLIC_WHATSAPP_MODE
  const nodeEnv = input && 'nodeEnv' in input ? input.nodeEnv : process.env.NODE_ENV
  const currentOrigin = input && 'currentOrigin' in input
    ? input.currentOrigin
    : (typeof window !== 'undefined' ? window.location.origin : appBaseUrl)

  const checks: MetaEnvironmentPreflightCheck[] = []

  checks.push(validateMetaId(appId, 'App ID Meta', 'APP_ID'))
  checks.push(validateMetaId(configId, 'Config ID Meta', 'CONFIG_ID'))
  checks.push(validateGraphApiVersion(graphApiVersion))
  const baseUrlCheck = validateAppBaseUrl(appBaseUrl, nodeEnv)
  checks.push(baseUrlCheck)
  checks.push(validateOriginMatch(appBaseUrl, currentOrigin, baseUrlCheck.passed))
  checks.push(validateWhatsAppMode(whatsappMode))

  const ready = checks.every((c) => c.passed)

  return {
    ready,
    checks,
    maskedAppId: maskMetaPublicId(appId),
    maskedConfigId: maskMetaPublicId(configId),
    maskedGraphApiVersion: graphApiVersion && graphApiVersion.trim() === graphApiVersion ? graphApiVersion : '••••',
    maskedOrigin: appBaseUrl && appBaseUrl.trim() === appBaseUrl ? sanitizeOriginForDisplay(appBaseUrl) : '••••',
    message: ready
      ? 'La configuración del entorno de Meta es válida y segura para Coexistence.'
      : 'La configuración pública del entorno de Meta no es válida o no coincide con el origen actual.',
  }
}

export function validateMetaStartConfigurationMatch(
  startConfig: {
    appId?: string
    configId?: string
    graphApiVersion?: string
  },
  expectedInput?: MetaEnvironmentPreflightInput,
): boolean {
  const expectedAppId = expectedInput && 'appId' in expectedInput ? expectedInput.appId : process.env.NEXT_PUBLIC_META_APP_ID
  const expectedConfigId = expectedInput && 'configId' in expectedInput ? expectedInput.configId : process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID
  const expectedGraphVersion = expectedInput && 'graphApiVersion' in expectedInput ? expectedInput.graphApiVersion : process.env.NEXT_PUBLIC_META_GRAPH_API_VERSION

  if (!startConfig || typeof startConfig !== 'object') return false
  if (
    !startConfig.appId
    || !startConfig.configId
    || !startConfig.graphApiVersion
    || !expectedAppId
    || !expectedConfigId
    || !expectedGraphVersion
  ) {
    return false
  }

  return (
    startConfig.appId === expectedAppId
    && startConfig.configId === expectedConfigId
    && startConfig.graphApiVersion === expectedGraphVersion
  )
}

function validateMetaId(
  val: string | undefined,
  label: string,
  key: 'APP_ID' | 'CONFIG_ID',
): MetaEnvironmentPreflightCheck {
  const masked = maskMetaPublicId(val)
  if (val === undefined || val === null) {
    return {
      key,
      label,
      passed: false,
      message: `${label} no está configurado.`,
      valueMasked: masked,
    }
  }
  if (typeof val !== 'string' || val.length === 0) {
    return {
      key,
      label,
      passed: false,
      message: `${label} no puede estar vacío.`,
      valueMasked: masked,
    }
  }
  if (val !== val.trim()) {
    return {
      key,
      label,
      passed: false,
      message: `${label} contiene espacios perimetrales.`,
      valueMasked: masked,
    }
  }
  if (!META_ID_REGEX.test(val)) {
    return {
      key,
      label,
      passed: false,
      message: `${label} debe contener únicamente entre 5 y 32 dígitos.`,
      valueMasked: masked,
    }
  }
  return {
    key,
    label,
    passed: true,
    message: `${label} es válido.`,
    valueMasked: masked,
  }
}

function validateGraphApiVersion(
  val: string | undefined,
): MetaEnvironmentPreflightCheck {
  const key = 'GRAPH_API_VERSION'
  const label = 'Versión Graph API'
  if (val === undefined || val === null) {
    return { key, label, passed: false, message: 'La versión de Graph API no está configurada.' }
  }
  if (typeof val !== 'string' || val.length === 0) {
    return { key, label, passed: false, message: 'La versión de Graph API no puede estar vacía.' }
  }
  if (val !== val.trim()) {
    return { key, label, passed: false, message: 'La versión de Graph API contiene espacios perimetrales.' }
  }
  if (!GRAPH_VERSION_REGEX.test(val)) {
    return { key, label, passed: false, message: 'La versión de Graph API no tiene un formato válido (ej. v23.0).' }
  }
  if (!ALLOWED_GRAPH_API_VERSIONS.has(val)) {
    return { key, label, passed: false, message: 'La versión de Graph API no pertenece a la lista de versiones permitidas.' }
  }
  return { key, label, passed: true, message: 'Versión de Graph API válida.' }
}

function validateAppBaseUrl(
  val: string | undefined,
  nodeEnv: string | undefined,
): MetaEnvironmentPreflightCheck {
  const key = 'APP_BASE_URL'
  const label = 'URL base de la aplicación'
  if (val === undefined || val === null) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_APP_BASE_URL no está configurado.' }
  }
  if (typeof val !== 'string' || val.length === 0) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_APP_BASE_URL no puede estar vacío.' }
  }
  if (val !== val.trim()) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_APP_BASE_URL contiene espacios perimetrales.' }
  }

  let parsed: URL
  try {
    parsed = new URL(val)
  } catch {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_APP_BASE_URL no es una URL válida.' }
  }

  if (val !== parsed.origin) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_APP_BASE_URL debe representar solo un origen (sin path, query o hash).' }
  }

  const isDev = nodeEnv === 'development'
  const isLocalhost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'

  if (!isDev) {
    if (parsed.protocol !== 'https:') {
      return { key, label, passed: false, message: 'HTTPS es obligatorio en producción para NEXT_PUBLIC_APP_BASE_URL.' }
    }
    if (isLocalhost) {
      return { key, label, passed: false, message: 'localhost y 127.0.0.1 no están permitidos en producción.' }
    }
  } else {
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { key, label, passed: false, message: 'El protocolo debe ser http o https.' }
    }
  }

  return { key, label, passed: true, message: 'NEXT_PUBLIC_APP_BASE_URL es un origen válido.' }
}

function validateOriginMatch(
  appBaseUrl: string | undefined,
  currentOrigin: string | undefined,
  baseUrlValid: boolean,
): MetaEnvironmentPreflightCheck {
  const key = 'ORIGIN_MATCH'
  const label = 'Coincidencia de origen real'
  if (!baseUrlValid || !appBaseUrl) {
    return { key, label, passed: false, message: 'No se puede validar el origen debido a URL base inválida.' }
  }
  if (!currentOrigin) {
    return { key, label, passed: false, message: 'El origen actual de la ventana no está disponible.' }
  }
  if (currentOrigin !== appBaseUrl) {
    return { key, label, passed: false, message: 'El origen real de la ventana no coincide exactamente con NEXT_PUBLIC_APP_BASE_URL.' }
  }
  return { key, label, passed: true, message: 'El origen real coincide exactamente con NEXT_PUBLIC_APP_BASE_URL.' }
}

function validateWhatsAppMode(
  val: string | undefined,
): MetaEnvironmentPreflightCheck {
  const key = 'WHATSAPP_MODE'
  const label = 'Modo WhatsApp'
  if (val === undefined || val === null) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_WHATSAPP_MODE no está configurado.' }
  }
  if (typeof val !== 'string' || val.length === 0) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_WHATSAPP_MODE no puede estar vacío.' }
  }
  if (val !== val.trim()) {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_WHATSAPP_MODE contiene espacios perimetrales.' }
  }
  if (val !== 'coexistence') {
    return { key, label, passed: false, message: 'NEXT_PUBLIC_WHATSAPP_MODE debe ser exactamente "coexistence".' }
  }
  return { key, label, passed: true, message: 'Modo Coexistence configurado correctamente.' }
}

function sanitizeOriginForDisplay(origin: string): string {
  try {
    const parsed = new URL(origin)
    return parsed.origin
  } catch {
    return '••••'
  }
}
