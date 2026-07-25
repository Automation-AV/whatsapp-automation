import { 
  signInWithRedirect, 
  GoogleAuthProvider, 
  signInWithEmailAndPassword, 
  signOut,
  onAuthStateChanged,
  User,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth'
import { auth } from './firebaseClient'
import { postJson } from './apiClient'

const googleProvider = new GoogleAuthProvider()

/**
 * Inicia sesión utilizando Google mediante Redirección.
 * Ideal para entornos locales de desarrollo y emuladores para evitar bloqueos de popups.
 */
export async function signInWithGoogle() {
  try {
    return await signInWithRedirect(auth, googleProvider)
  } catch (error) {
    console.error("Error en signInWithGoogle:", error)
    throw error
  }
}

/**
 * Inicia sesión con correo electrónico y contraseña.
 * Requerido por el formulario de la página de login.
 */
export async function loginWithEmail(email: string, pass: string): Promise<User> {
  try {
    const result = await signInWithEmailAndPassword(auth, email, pass)
    return result.user
  } catch (error) {
    console.error("Error en loginWithEmail:", error)
    throw error
  }
}

export async function registerWithEmail(email: string, password: string, name: string): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(result.user, { displayName: name })
  await postJson('onboardUser', { name })
  return result.user
}

/**
 * Escucha los cambios en el estado de autenticación del usuario.
 * Requerido por el hook useAuth para proteger las rutas privadas.
 */
export function subscribeAuthState(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback)
}

/**
 * Cierra la sesión del usuario actual en la plataforma.
 */
export async function logout() {
  try {
    await signOut(auth)
  } catch (error) {
    console.error("Error en logout:", error)
    throw error
  }
}
