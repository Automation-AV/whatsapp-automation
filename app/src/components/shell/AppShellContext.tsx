'use client'

import {
  createContext,
  useContext,
  type ReactNode,
} from 'react'

import type { DashboardRuntime } from '@/types/dashboard'

interface AppShellRuntimeValue {
  runtime: DashboardRuntime | null
  loading: boolean
  error: string
  refresh: () => Promise<void>
}

const AppShellRuntimeContext =
  createContext<AppShellRuntimeValue | null>(null)

export function AppShellRuntimeProvider({
  value,
  children,
}: {
  value: AppShellRuntimeValue
  children: ReactNode
}) {
  return (
    <AppShellRuntimeContext.Provider value={value}>
      {children}
    </AppShellRuntimeContext.Provider>
  )
}

export function useAppShellRuntime() {
  const context = useContext(AppShellRuntimeContext)

  if (!context) {
    throw new Error(
      'useAppShellRuntime must be used inside AppShellRuntimeProvider',
    )
  }

  return context
}
