import type { PilotFlags } from './pilot'

export interface ReadinessInput {
  firebaseInitialized: boolean
  nonSecretConfigurationPresent: boolean
  whatsappIntegrationConfigured: boolean
  serverSecretsConfigured: boolean
  flags: PilotFlags
}

export function buildReadinessResponse(input: ReadinessInput) {
  const ready = input.firebaseInitialized && input.nonSecretConfigurationPresent && input.whatsappIntegrationConfigured && input.serverSecretsConfigured
  return {
    status: ready ? 'ready' : 'not-ready',
    checks: {
      firebaseInitialized: input.firebaseInitialized,
      nonSecretConfigurationPresent: input.nonSecretConfigurationPresent,
      whatsappIntegrationConfigured: input.whatsappIntegrationConfigured,
      serverSecretsConfigured: input.serverSecretsConfigured,
      pilotEnabled: input.flags.pilotEnabled,
      whatsappEnabled: input.flags.whatsappEnabled,
      outboundEnabled: input.flags.outboundEnabled,
      automaticRepliesEnabled: input.flags.automaticRepliesEnabled,
      aiRepliesEnabled: input.flags.aiRepliesEnabled
    }
  }
}
