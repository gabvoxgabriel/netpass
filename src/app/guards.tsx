import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { isAdminRole, type UserRole } from '@/types'

function FullPageAuthSpinner() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Verifying your session...</p>
    </div>
  )
}

/**
 * Ensures any protected route (`/checkout/:packageId`, `/app/*`, `/admin/*`)
 * redirects unauthenticated visitors to `/login` while preserving `state.from`.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, user, isAuthenticated, isLoading, isPasswordRecovery } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <FullPageAuthSpinner />
  }

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />
  }

  if (!session || !user || !isAuthenticated) {
    const returnPath = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from: returnPath }} />
  }

  return <>{children}</>
}

/**
 * Enforces role-based route access from the backend-sourced auth context.
 * Students attempting `/admin/*` are redirected to the student workspace and
 * admin UI components/queries are never mounted.
 */
export function RoleRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[]
  children: ReactNode
}) {
  const { session, user, isAuthenticated, isLoading, isPasswordRecovery } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <FullPageAuthSpinner />
  }

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />
  }

  if (!session || !isAuthenticated || !user) {
    const returnPath = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from: returnPath }} />
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/app/dashboard" replace />
  }

  return <>{children}</>
}

/**
 * Redirects already-signed-in users away from `/login` and `/register` to their safe return path
 * or default dashboard.
 */
export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { session, user, isAuthenticated, isLoading, isPasswordRecovery } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <FullPageAuthSpinner />
  }

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />
  }

  if (session && isAuthenticated && user) {
    const state = location.state as { from?: unknown } | null
    const rawFrom = typeof state?.from === 'string' ? state.from : null
    const safeFrom =
      rawFrom &&
      rawFrom.startsWith('/') &&
      !rawFrom.startsWith('//') &&
      (isAdminRole(user.role) || !rawFrom.startsWith('/admin'))
        ? rawFrom
        : null
    const fallback = isAdminRole(user.role) ? '/admin' : '/app/dashboard'
    return <Navigate to={safeFrom ?? fallback} replace />
  }

  return <>{children}</>
}
