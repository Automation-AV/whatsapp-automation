'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthState } from '@/hooks/useAuth'
import Loading from './Loading'

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthState()
  const router = useRouter()
  const [authorized, setAuthorized] = useState(false)

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push('/login')
      } else {
        setAuthorized(true)
      }
    }
  }, [user, loading, router])

  if (loading || !authorized) {
    return <Loading />
  }

  return <>{children}</>
}
