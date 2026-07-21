import React from 'react'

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
      <head>
        {/* Inyectamos el motor de Tailwind directamente por CDN */}
        <script src="https://cdn.tailwindcss.com"></script>
        {/* Configuramos los colores personalizados del tema oscuro */}
        <script dangerouslySetInnerHTML={{
          __html: `
            tailwind.config = {
              theme: {
                extend: {
                  colors: {
                    slate: {
                      900: '#0f172a',
                      950: '#020617',
                    }
                  }
                }
              }
            }
          `
        }} />
      </head>
      <body className="bg-[#020617] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  )
}