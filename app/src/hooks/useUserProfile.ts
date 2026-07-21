'use client'

import { useEffect, useState } from 'react'
import { useAuthState } from '@/hooks/useAuth'
import { fetchUserProfile, type UserProfile } from '@/lib/profileService'

export function useUserProfile() {
  const { user, loading } = useAuthState()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)

  useEffect(() => {
    if (!loading && user) {
      fetchUserProfile(user.uid)
        .then((data) => setProfile(data))
        .finally(() => setProfileLoading(false))
    } else if (!loading && !user) {
      setProfile(null)
      setProfileLoading(false)
    }
  }, [user, loading])

  return { user, profile, loading: loading || profileLoading }
}
