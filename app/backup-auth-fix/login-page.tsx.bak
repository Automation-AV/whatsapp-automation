'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation' // 👈 Importamos el enrutador nativo de Next.js
import { loginWithEmail, signInWithGoogle } from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter() // 👈 Inicializamos el enrutador
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('') // Limpiamos errores previos antes de intentar entrar
    
    try {
      console.log("⏳ Solicitando inicio de sesión a Firebase...")
      await loginWithEmail(email, password)
      
      console.log("🚀 ¡Autenticado con éxito! Redirigiendo al dashboard...")
      router.push('/dashboard') // 👈 Redirección explícita al panel de control
      
    } catch (err: any) {
      setError('Ocurrió un error al iniciar sesión. Verifica tus credenciales.')
      console.error("❌ Error en el formulario de login:", err)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8 flex items-center justify-center">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-10 shadow-xl shadow-slate-950/20">
        <h1 className="text-3xl font-semibold text-white">Iniciar sesión</h1>
        
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label className="block text-sm text-slate-400">Correo electrónico</label>
            <input
              type="email"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400">Contraseña</label>
            <input
              type="password"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          {error ? <p className="text-sm text-rose-400 font-medium">{error}</p> : null}
          
          <button 
            type="submit"
            className="w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Entrar
          </button>
        </form>
        
        <div className="mt-6 border-t border-slate-800 pt-6 text-center">
          <button
            onClick={() => signInWithGoogle()}
            className="inline-flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 transition hover:border-emerald-400"
          >
            Iniciar con Google
          </button>
        </div>
      </div>
    </main>
  )
}