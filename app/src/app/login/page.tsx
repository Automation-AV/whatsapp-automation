'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

import {
  completeGoogleRedirect,
  loginWithEmail,
  signInWithGoogle,
  subscribeAuthState,
} from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [checkingSession, setCheckingSession] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    async function initializeAuthentication() {
      try {
        /*
         * Primero comprobamos si estamos regresando desde Google.
         * Si existe resultado, completamos el onboarding antes de entrar
         * al dashboard.
         */
        const redirectedUser = await completeGoogleRedirect()

        if (!active) {
          return
        }

        if (redirectedUser) {
          router.replace('/dashboard')
          return
        }

        /*
         * Si no venimos de una redirección, comprobamos si Firebase
         * ya tiene una sesión válida guardada.
         */
        unsubscribe = subscribeAuthState((currentUser) => {
          if (!active) {
            return
          }

          setCheckingSession(false)

          if (currentUser) {
            router.replace('/dashboard')
          }
        })
      } catch (authenticationError) {
        console.error(
          'Error comprobando la autenticación:',
          authenticationError,
        )

        if (active) {
          setCheckingSession(false)
          setError(
            'Google inició la sesión, pero no se pudo completar el acceso a la aplicación.',
          )
        }
      }
    }

    void initializeAuthentication()

    return () => {
      active = false

      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [router])

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError('')
    setSubmitting(true)

    try {
      console.log('Solicitando inicio de sesión a Firebase...')

      await loginWithEmail(email, password)

      console.log('Usuario autenticado. Redirigiendo al dashboard...')

      router.replace('/dashboard')
    } catch (loginError) {
      console.error('Error en el formulario de login:', loginError)

      setError(
        'No se pudo iniciar sesión. Verifica el correo y la contraseña.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError('')
    setSubmitting(true)

    try {
      await signInWithGoogle()
    } catch (googleError) {
      console.error('Error iniciando sesión con Google:', googleError)

      setError('No se pudo iniciar sesión con Google.')
      setSubmitting(false)
    }
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-100">
        <p className="text-sm text-slate-400">
          Comprobando sesión...
        </p>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-100">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-10 shadow-xl shadow-slate-950/20">
        <h1 className="text-3xl font-semibold text-white">
          Iniciar sesión
        </h1>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label
              htmlFor="email"
              className="block text-sm text-slate-400"
            >
              Correo electrónico
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm text-slate-400"
            >
              Contraseña
            </label>

            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
              required
            />
          </div>

          {error ? (
            <p className="text-sm font-medium text-rose-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Procesando...' : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-6 text-center">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 transition hover:border-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? 'Conectando con Google...'
              : 'Iniciar con Google'}
          </button>
        </div>
      </div>
    </main>
  )
}
