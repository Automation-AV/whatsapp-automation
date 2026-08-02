'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

import { useAuthState } from '@/hooks/useAuth'
import {
  getAuthErrorMessage,
  registerWithEmail,
} from '@/lib/auth'

export default function RegisterPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuthState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!authLoading && user && !submitting) {
      router.replace('/dashboard')
    }
  }, [authLoading, router, submitting, user])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setError('')
    setSubmitting(true)

    try {
      await registerWithEmail(email, password, name.trim())
      router.replace('/dashboard')
    } catch (registerError) {
      setError(getAuthErrorMessage(registerError, 'register'))
      setSubmitting(false)
      console.error(registerError)
    }
  }

  if (authLoading || (user && !submitting)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-100">
        <p className="text-sm text-slate-400">
          Comprobando sesión...
        </p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-10 shadow-xl shadow-slate-950/20">
        <h1 className="text-3xl font-semibold text-white">Crear cuenta</h1>
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label className="block text-sm text-slate-400">Nombre</label>
            <input
              type="text"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
              autoComplete="name"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400">Correo electrónico</label>
            <input
              type="email"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              autoComplete="email"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-slate-400">Contraseña</label>
            <input
              type="password"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              autoComplete="new-password"
              minLength={6}
              required
            />
          </div>
          {error ? <p className="text-sm text-rose-400">{error}</p> : null}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Creando cuenta...' : 'Registrar'}
          </button>
        </form>
      </div>
    </main>
  )
}
