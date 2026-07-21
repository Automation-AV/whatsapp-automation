import { initializeApp, getApps, getApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

// Corregimos las claves vacías en desarrollo local para que Firebase no lance 'invalid-api-key'
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "mock-api-key-for-local-emulator",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "localhost:9099",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-saas-project",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "demo-saas-project.appspot.com",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1234567890:web:1234567890"
}

// Inicializar la App
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp()

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)

// 🚀 CONECTAR A LOS EMULADORES LOCALES EN MODO DESARROLLO
if (process.env.NODE_ENV === 'development') {
  // Conectar Auth al puerto 9099
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  
  // Conectar Firestore al puerto 8080
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}