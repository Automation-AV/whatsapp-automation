import {
  validateMetaEnvironmentPreflight,
  validateMetaStartConfigurationMatch,
} from './metaEnvironmentPreflight.ts'

export type EmbeddedSignupUiPhase =
  | 'idle'
  | 'loading'
  | 'waiting_meta'
  | 'completing'
  | 'connected'
  | 'error'

export interface EmbeddedSignupUiState {
  phase: EmbeddedSignupUiPhase
  message: string
  retryAllowed: boolean
}

export interface EmbeddedSignupStartData {
  appId: string
  configId: string
  graphApiVersion: string
  state: string
  nonce: string
  expiresAt: string
}

export interface EmbeddedSignupMetaData {
  authorizationCode: string
  sessionInfo: { wabaId: string; phoneNumberId?: string }
}

export interface EmbeddedSignupCompleteData {
  mode: 'coexistence'
  connectionStatus: 'connected'
  wabaIdMasked: string
  phoneNumberIdMasked: string
  tokenExpiresAt: string
  lastValidatedAt: string
}

interface EmbeddedSignupFlowDependencies {
  start(
    companyId: string,
    signal: AbortSignal,
  ): Promise<EmbeddedSignupStartData>
  launchMeta(
    configuration: EmbeddedSignupStartData,
    signal: AbortSignal,
  ): Promise<EmbeddedSignupMetaData>
  complete(
    input: {
      companyId: string
      state: string
      nonce: string
      authorizationCode: string
      sessionInfo: { wabaId: string; phoneNumberId?: string }
    },
    signal: AbortSignal,
  ): Promise<EmbeddedSignupCompleteData>
}

export const INITIAL_EMBEDDED_SIGNUP_STATE: EmbeddedSignupUiState = {
  phase: 'idle',
  message: 'WhatsApp Business está listo para conectarse mediante Coexistence.',
  retryAllowed: true,
}

export function canManageWhatsAppIntegration(role: string): boolean {
  return role === 'owner' || role === 'admin'
}

export class WhatsAppEmbeddedSignupFlow {
  private readonly companyId: string
  private readonly role: string
  private readonly dependencies: EmbeddedSignupFlowDependencies
  private activeRun: Promise<EmbeddedSignupUiPhase> | null = null
  private abortController: AbortController | null = null
  private completionAttempted = false
  private disposed = false

  constructor(
    companyId: string,
    role: string,
    dependencies: EmbeddedSignupFlowDependencies,
  ) {
    this.companyId = companyId
    this.role = role
    this.dependencies = dependencies
  }

  begin(
    update: (state: EmbeddedSignupUiState) => void,
  ): Promise<EmbeddedSignupUiPhase> {
    if (this.activeRun) return this.activeRun
    if (this.disposed) return Promise.resolve('error')

    this.activeRun = this.execute(update).finally(() => {
      this.activeRun = null
      this.abortController = null
    })
    return this.activeRun
  }

  cancel(): void {
    this.abortController?.abort()
  }

  dispose(): void {
    this.disposed = true
    this.abortController?.abort()
  }

  private async execute(
    update: (state: EmbeddedSignupUiState) => void,
  ): Promise<EmbeddedSignupUiPhase> {
    if (!canManageWhatsAppIntegration(this.role)) {
      this.emit(update, {
        phase: 'error',
        message: 'Solo propietarios y administradores pueden conectar WhatsApp.',
        retryAllowed: false,
      })
      return 'error'
    }
    if (!this.companyId || this.completionAttempted) {
      this.emit(update, {
        phase: 'error',
        message: 'Actualiza el estado del dashboard antes de volver a intentarlo.',
        retryAllowed: false,
      })
      return 'error'
    }

    const preflight = validateMetaEnvironmentPreflight()
    if (!preflight.ready) {
      this.emit(update, {
        phase: 'error',
        message: preflight.message || 'La configuración del entorno no es válida para Coexistence.',
        retryAllowed: false,
      })
      return 'error'
    }

    const controller = new AbortController()
    this.abortController = controller
    let startData: EmbeddedSignupStartData | null = null
    let metaData: EmbeddedSignupMetaData | null = null

    this.emit(update, {
      phase: 'loading',
      message: 'Preparando una sesión segura con Meta…',
      retryAllowed: false,
    })

    try {
      try {
        startData = await this.dependencies.start(
          this.companyId,
          controller.signal,
        )
      } catch {
        if (controller.signal.aborted) return this.cancelled(update)
        this.emit(update, {
          phase: 'error',
          message: 'No se pudo iniciar la conexión. Inténtalo de nuevo.',
          retryAllowed: true,
        })
        return 'error'
      }

      if (!validateMetaStartConfigurationMatch(startData)) {
        if (startData) {
          startData.state = ''
          startData.nonce = ''
          startData = null
        }
        this.emit(update, {
          phase: 'error',
          message: 'La configuración retornada por la sesión no coincide con el entorno esperado.',
          retryAllowed: true,
        })
        return 'error'
      }

      this.emit(update, {
        phase: 'waiting_meta',
        message: 'Completa el proceso de Coexistence en la ventana segura de Meta.',
        retryAllowed: false,
      })

      try {
        metaData = await this.dependencies.launchMeta(
          startData,
          controller.signal,
        )
      } catch (error) {
        if (
          controller.signal.aborted
          || safeErrorCode(error) === 'META_CANCELLED'
        ) return this.cancelled(update)
        if (safeErrorCode(error) === 'META_TIMEOUT') {
          this.emit(update, {
            phase: 'error',
            message: 'La sesión de Meta agotó el tiempo. Puedes iniciar una nueva.',
            retryAllowed: true,
          })
          return 'error'
        }
        this.emit(update, {
          phase: 'error',
          message: 'Meta no pudo completar la autorización de Coexistence.',
          retryAllowed: true,
        })
        return 'error'
      }

      this.completionAttempted = true
      this.emit(update, {
        phase: 'completing',
        message: 'Validando la cuenta y guardando la credencial de forma segura…',
        retryAllowed: false,
      })

      try {
        await this.dependencies.complete({
          companyId: this.companyId,
          state: startData.state,
          nonce: startData.nonce,
          authorizationCode: metaData.authorizationCode,
          sessionInfo: { ...metaData.sessionInfo },
        }, controller.signal)
      } catch {
        this.emit(update, {
          phase: 'error',
          message: 'No se pudo confirmar la conexión. Actualiza el estado antes de reintentar.',
          retryAllowed: false,
        })
        return 'error'
      }

      this.emit(update, {
        phase: 'connected',
        message: 'WhatsApp Business se conectó correctamente mediante Coexistence.',
        retryAllowed: false,
      })
      return 'connected'
    } finally {
      if (startData) {
        startData.state = ''
        startData.nonce = ''
      }
      if (metaData) {
        metaData.authorizationCode = ''
        metaData.sessionInfo.wabaId = ''
        delete metaData.sessionInfo.phoneNumberId
      }
      startData = null
      metaData = null
    }
  }

  private cancelled(
    update: (state: EmbeddedSignupUiState) => void,
  ): EmbeddedSignupUiPhase {
    this.emit(update, {
      phase: 'idle',
      message: 'Conexión cancelada. No se guardó ninguna credencial.',
      retryAllowed: true,
    })
    return 'idle'
  }

  private emit(
    update: (state: EmbeddedSignupUiState) => void,
    state: EmbeddedSignupUiState,
  ): void {
    if (!this.disposed) update(state)
  }
}

function safeErrorCode(error: unknown): string | null {
  return error && typeof error === 'object' && 'code' in error
    && typeof (error as { code?: unknown }).code === 'string'
    ? (error as { code: string }).code
    : null
}
