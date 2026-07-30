import React from 'react'
import "./globals.css";

export const metadata = {
  title: 'BuildAI - Dashboard',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body className="bg-[#020617] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  )
}
