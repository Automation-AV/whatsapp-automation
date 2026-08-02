import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'

import { auth } from './firebaseClient'
import { postJson } from './apiClient'

const googleProvider = new GoogleAuthProvider()

googleProvider.setCustomParameters({
  prompt: 'select_account',
})

export type AuthOperation =
  | 'google'
  | 'login'
  | 'register'
  | 'password-reset'

const sharedAuthErrors: Record<string, string> = {
  'auth/invalid-api-key':
    'La configuración de Firebase no es válida. Contacta con soporte.',
  'auth/network-request-failed':
    'No se pudo conectar con Firebase. Revisa tu conexión e inténtalo de nuevo.',
  'auth/too-many-requests':
    'Se han realizado demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/user-disabled':
    'Esta cuenta está deshabilitada. Contacta con soporte.',
}

const operationAuthErrors: Record<
  AuthOperation,
  Record<string, string>
> = {
  google: {
    'auth/popup-blocked':
      'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
    'auth/popup-closed-by-user':
      'La ventana de Google se cerró antes de completar el acceso.',
    'auth/unauthorized-domain':
      'Este dominio no está autorizado para iniciar sesión con Google.',
    'auth/operation-not-allowed':
      'El acceso con Google no está habilitado en Firebase.',
    'auth/account-exists-with-different-credential':
      'Ya existe una cuenta con este correo usando otro método de acceso.',
  },
  login: {
    'auth/invalid-credential':
      'El correo o la contraseña no son correctos.',
    'auth/invalid-login-credentials':
      'El correo o la contraseña no son correctos.',
    'auth/user-not-found':
      'El correo o la contraseña no son correctos.',
    'auth/wrong-password':
      'El correo o la contraseña no son correctos.',
    'auth/invalid-email':
      'Introduce un correo electrónico válido.',
    'auth/operation-not-allowed':
      'El acceso con correo y contraseña no está habilitado en Firebase.',
  },
  register: {
    'auth/email-already-in-use':
      'Ya existe una cuenta con este correo electrónico.',
    'auth/invalid-email':
      'Introduce un correo electrónico válido.',
    'auth/weak-password':
      'La contraseña debe tener al menos 6 caracteres.',
    'auth/missing-password': 'Introduce una contraseña.',
    'auth/operation-not-allowed':
      'El registro con correo y contraseña no está habilitado en Firebase.',
  },
  'password-reset': {
    'auth/invalid-email':
      'Introduce un correo electrónico válido.',
    'auth/missing-email':
      'Introduce el correo electrónico de tu cuenta.',
    'auth/user-not-found':
      'No existe una cuenta con este correo electrónico.',
    'auth/operation-not-allowed':
      'La recuperación por correo no está habilitada en Firebase.',
  },
}

const fallbackMessages: Record<AuthOperation, string> = {
  google: 'No se pudo iniciar sesión con Google.',
  login: 'No se pudo iniciar sesión.',
  register: 'No se pudo crear la cuenta.',
  'password-reset':
    'No se pudo enviar el correo de recuperación.',
}

export function getAuthErrorMessage(
  error: unknown,
  operation: AuthOperation,
): string {
  if (!(error instanceof FirebaseError)) {
    return fallbackMessages[operation]
  }

  return (
    operationAuthErrors[operation][error.code] ||
    sharedAuthErrors[error.code] ||
    `${fallbackMessages[operation]} (${error.code})`
  )
}

/**
 * Inicia sesión mediante Google usando una ventana emergente.
 *
 * Al completar la autenticación también ejecuta el onboarding,
 * creando o recuperando la empresa asociada al usuario.
 */
export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider)

    const name =
      result.user.displayName?.trim() ||
      result.user.email?.split('@')[0] ||
      'Usuario'

    await postJson('onboardUser', { name })

    return result.user
  } catch (error) {
    console.error('Error iniciando sesión con Google:', error)
    throw error
  }
}

/**
 * Inicia sesión con correo electrónico y contraseña.
 */
export async function loginWithEmail(
  email: string,
  password: string,
): Promise<User> {
  try {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password,
    )

    return result.user
  } catch (error) {
    console.error('Error iniciando sesión con correo:', error)
    throw error
  }
}

/**
 * Registra un usuario con correo y contraseña y ejecuta su onboarding.
 */
export async function registerWithEmail(
  email: string,
  password: string,
  name: string,
): Promise<User> {
  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    )

    await updateProfile(result.user, {
      displayName: name,
    })

    await postJson('onboardUser', { name })

    return result.user
  } catch (error) {
    console.error('Error registrando usuario:', error)
    throw error
  }
}

/**
 * Envía el correo de recuperación de contraseña de Firebase.
 */
export async function requestPasswordReset(
  email: string,
): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email)
  } catch (error) {
    console.error(
      'Error enviando el correo de recuperación:',
      error,
    )
    throw error
  }
}

/**
 * Escucha los cambios en la sesión de Firebase.
 */
export function subscribeAuthState(
  callback: (user: User | null) => void,
) {
  return onAuthStateChanged(auth, callback)
}

/**
 * Cierra la sesión del usuario actual.
 */
export async function logout(): Promise<void> {
  try {
    await signOut(auth)
  } catch (error) {
    console.error('Error cerrando sesión:', error)
    throw error
  }
}
