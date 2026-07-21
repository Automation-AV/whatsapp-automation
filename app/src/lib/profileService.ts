import { doc, getDoc } from 'firebase/firestore'
import { db } from './firebaseClient'

export interface UserProfile {
  uid: string
  companyId: string
  role: 'owner' | 'admin' | 'manager' | 'agent' | 'viewer'
  profile: {
    name?: string | null
    email?: string | null
  }
}

export async function fetchUserProfile(uid: string) {
  const userRef = doc(db, 'users', uid)
  const snapshot = await getDoc(userRef)
  if (!snapshot.exists()) return null
  return snapshot.data() as UserProfile
}
