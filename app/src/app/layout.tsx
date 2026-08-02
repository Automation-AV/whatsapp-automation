import React from 'react'
import { Inter, Sora } from 'next/font/google'

import RouteAuthBoundary from '@/components/RouteAuthBoundary'

import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

const sora = Sora({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sora',
})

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
      <body
        className={`${inter.variable} ${sora.variable} min-h-screen bg-ava-background text-ava-text antialiased`}
      >
        <RouteAuthBoundary>{children}</RouteAuthBoundary>
      </body>
    </html>
  )
}
