'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

import { useAuthState } from '@/hooks/useAuth'
import {
  getAuthErrorMessage,
  loginWithEmail,
  requestPasswordReset,
  signInWithGoogle,
} from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuthState()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  useEffect(() => {
    if (!authLoading && user && !submitting) {
      router.replace('/dashboard')
    }
  }, [authLoading, router, submitting, user])

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError('')
    setSubmitting(true)

    try {
      await loginWithEmail(email, password)
      router.replace('/dashboard')
    } catch (loginError) {
      console.error('Error en el formulario de login:', loginError)
      setError(getAuthErrorMessage(loginError, 'login'))
      setSubmitting(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError('')
    setSubmitting(true)

    try {
      await signInWithGoogle()
      router.replace('/dashboard')
    } catch (googleError) {
      console.error('Error iniciando sesión con Google:', googleError)
      setError(getAuthErrorMessage(googleError, 'google'))
      setSubmitting(false)
    }
  }

  const handlePasswordReset = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')
    setResetSent(false)
    setSubmitting(true)

    try {
      await requestPasswordReset(email)
      setResetSent(true)
    } catch (resetError) {
      console.error(
        'Error en el formulario de recuperación:',
        resetError,
      )
      setError(
        getAuthErrorMessage(resetError, 'password-reset'),
      )
    } finally {
      setSubmitting(false)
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
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-100">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-10 shadow-xl shadow-slate-950/20">
        <h1 className="text-3xl font-semibold text-white">
          {resetMode ? 'Recuperar contraseña' : 'Iniciar sesión'}
        </h1>

        {resetMode ? (
          <form
            onSubmit={handlePasswordReset}
            className="mt-8 space-y-6"
          >
            <p className="text-sm leading-6 text-slate-400">
              Introduce tu correo y te enviaremos un enlace para
              crear una nueva contraseña.
            </p>

            <div>
              <label
                htmlFor="reset-email"
                className="block text-sm text-slate-400"
              >
                Correo electrónico
              </label>

              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
                required
              />
            </div>

            {resetSent ? (
              <p className="text-sm font-medium text-emerald-400">
                Si existe una cuenta con ese correo, recibirás el
                enlace de recuperación en unos minutos.
              </p>
            ) : null}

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
              {submitting
                ? 'Enviando...'
                : 'Enviar enlace de recuperación'}
            </button>

            <button
              type="button"
              onClick={() => {
                setResetMode(false)
                setResetSent(false)
                setError('')
              }}
              disabled={submitting}
              className="w-full text-sm text-slate-400 transition hover:text-white disabled:opacity-60"
            >
              Volver a iniciar sesión
            </button>
          </form>
        ) : (
          <>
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

                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true)
                    setError('')
                  }}
                  disabled={submitting}
                  className="mt-3 text-sm text-emerald-400 transition hover:text-emerald-300 disabled:opacity-60"
                >
                  ¿Has olvidado tu contraseña?
                </button>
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
          </>
        )}
      </div>
    </main>
  )
}
