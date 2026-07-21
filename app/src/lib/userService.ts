import type { User } from 'firebase/auth'
import { postJson } from './apiClient'
import { fetchUserProfile, type UserProfile } from './profileService'

export async function ensureUserCompany(user: User): Promise<UserProfile> {
  const existing = await fetchUserProfile(user.uid)
  if (existing) return existing
  return postJson('onboardUser', { name: user.displayName ?? 'Empresa' })
}

export const getUserProfile = fetchUserProfile
