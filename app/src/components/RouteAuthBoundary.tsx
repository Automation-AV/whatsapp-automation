'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import Loading from '@/components/Loading'
import { useAuthState } from '@/hooks/useAuth'

const publicRoutes = new Set(['/', '/login', '/register'])

export default function RouteAuthBoundary({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading } = useAuthState()

  const normalizedPath =
    pathname !== '/' ? pathname.replace(/\/+$/, '') : pathname
  const isPublicRoute = publicRoutes.has(normalizedPath)

  useEffect(() => {
    if (!isPublicRoute && !loading && !user) {
      router.replace('/login')
    }
  }, [isPublicRoute, loading, router, user])

  if (isPublicRoute) {
    return <>{children}</>
  }

  if (loading || !user) {
    return <Loading />
  }

  return <>{children}</>
}
