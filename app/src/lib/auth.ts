import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'

import { auth } from './firebaseClient'
import { postJson } from './apiClient'

const googleProvider = new GoogleAuthProvider()

googleProvider.setCustomParameters({
  prompt: 'select_account',
})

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
 * Se mantiene temporalmente para que la página de login sea compatible
 * con el flujo anterior. Con popup no existe resultado de redirección.
 */
export async function completeGoogleRedirect(): Promise<User | null> {
  return null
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
