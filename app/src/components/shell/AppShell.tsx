'use client'

import { useState } from 'react'

import ProtectedLayout from '@/components/ProtectedLayout'
import Sidebar from '@/components/shell/Sidebar'
import Topbar from '@/components/shell/Topbar'
import { AppShellRuntimeProvider } from '@/components/shell/AppShellContext'
import { useDashboardRuntime } from '@/hooks/useDashboardRuntime'

export default function AppShell({
  children,
}: {
  children: React.ReactNode
}) {
  const [navigationOpen, setNavigationOpen] =
    useState(false)

  const runtimeState = useDashboardRuntime()

  return (
    <ProtectedLayout>
      <AppShellRuntimeProvider value={runtimeState}>
        <div className="ava-shell">
          <Sidebar
            open={navigationOpen}
            onClose={() => setNavigationOpen(false)}
          />

          <div className="relative z-10 min-h-screen lg:pl-72">
            <Topbar
              onOpenNavigation={() =>
                setNavigationOpen(true)
              }
            />

            <main className="ava-content px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
              <div className="mx-auto w-full max-w-[1520px]">
                {children}
              </div>
            </main>
          </div>
        </div>
      </AppShellRuntimeProvider>
    </ProtectedLayout>
  )
}
