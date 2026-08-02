'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthState } from '@/hooks/useAuth'
import Loading from './Loading'

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthState()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login')
    }
  }, [user, loading, router])

  if (loading || !user) {
    return <Loading />
  }

  return <>{children}</>
}
