'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuthState } from '@/hooks/useAuth'
import { fetchDashboardRuntime } from '@/lib/dashboardService'
import type { DashboardRuntime } from '@/types/dashboard'

export function useDashboardRuntime() {
  const { user, loading: authLoading } = useAuthState()

  const [runtime, setRuntime] =
    useState<DashboardRuntime | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (!user) {
      setRuntime(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const dashboard = await fetchDashboardRuntime()
      setRuntime(dashboard)
    } catch (runtimeError) {
      console.error(
        'Error cargando Dashboard Runtime:',
        runtimeError,
      )

      setRuntime(null)
      setError(
        'No se pudo cargar la información de la empresa.',
      )
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (authLoading) {
      return
    }

    void refresh()
  }, [authLoading, refresh])

  return {
    runtime,
    loading: authLoading || loading,
    error,
    refresh,
  }
}
