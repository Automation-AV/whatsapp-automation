import React from 'react'

import RouteAuthBoundary from '@/components/RouteAuthBoundary'

import './globals.css'

export const metadata = {
  title: 'AVA OS - Dashboard',
  description: 'Plataforma de automatización e inteligencia artificial',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-ava-background text-ava-text antialiased">
        <RouteAuthBoundary>{children}</RouteAuthBoundary>
      </body>
    </html>
  )
}
