export interface MetaMetric {
  metric: 'meta_messages_received' | 'meta_messages_sent' | 'meta_message_errors' | 'meta_processing_latency_ms' | 'meta_status_updates'
  value: number
  outcome?: string
  durationMs?: number
  companyId?: string
  messageType?: string
}

export function metaMetric(metric: MetaMetric['metric'], metadata: Omit<MetaMetric, 'metric' | 'value'> = {}): MetaMetric {
  return {
    metric,
    value: 1,
    ...(typeof metadata.durationMs === 'number' && Number.isFinite(metadata.durationMs) ? { durationMs: Math.max(0, Math.round(metadata.durationMs)) } : {}),
    ...(safeLabel(metadata.outcome) ? { outcome: safeLabel(metadata.outcome) } : {}),
    ...(safeLabel(metadata.companyId) ? { companyId: safeLabel(metadata.companyId) } : {}),
    ...(safeLabel(metadata.messageType) ? { messageType: safeLabel(metadata.messageType) } : {})
  }
}

function safeLabel(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const label = value.replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 80)
  return label || undefined
}
