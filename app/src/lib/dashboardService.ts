import { postJson } from './apiClient'
import type { DashboardRuntime } from '@/types/dashboard'

function isDashboardRuntime(
  value: unknown,
): value is DashboardRuntime {
  if (!value || typeof value !== 'object') {
    return false
  }

  const runtime = value as Partial<DashboardRuntime>

  return Boolean(
    runtime.company &&
      runtime.user &&
      runtime.metrics &&
      runtime.integrations,
  )
}

export async function fetchDashboardRuntime(): Promise<DashboardRuntime> {
  const response = await postJson('dashboardRuntime', {})

  if (!isDashboardRuntime(response)) {
    throw new Error('Invalid dashboard runtime response')
  }

  return response
}
