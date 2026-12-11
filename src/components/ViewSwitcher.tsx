import { ArrowLeftRight, LayoutDashboard, ShieldCheck } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { isAdminRole, type UserRole } from '@/types'

interface ViewSwitcherProps {
  role: UserRole | null | undefined
  compact?: boolean
}

/**
 * Workspace view switcher visible ONLY to authorised `admin` and `owner` accounts.
 * Switching views changes ONLY the active UI workspace (`/app/dashboard` vs `/admin`),
 * never the user's underlying role or authenticated session.
 */
export function ViewSwitcher({ role, compact = false }: ViewSwitcherProps) {
  const location = useLocation()
  const navigate = useNavigate()

  if (!isAdminRole(role)) {
    return null
  }

  const inAdminArea = location.pathname.startsWith('/admin')
  const targetPath = inAdminArea ? '/app/dashboard' : '/admin'

  return (
    <Button
      type="button"
      variant={inAdminArea ? 'outline' : 'navy'}
      size={compact ? 'sm' : 'default'}
      onClick={() => navigate(targetPath)}
      className="gap-2"
      title="Switch active UI workspace without changing your account role or session"
    >
      {inAdminArea ? (
        <>
          <LayoutDashboard className="h-4 w-4" />
          <span>{compact ? 'Student View' : 'Switch to Student Dashboard'}</span>
        </>
      ) : (
        <>
          <ShieldCheck className="h-4 w-4" />
          <span>{compact ? 'Admin Panel' : 'Switch to Admin Dashboard'}</span>
          <ArrowLeftRight className="hidden h-3.5 w-3.5 opacity-75 sm:inline" />
        </>
      )}
    </Button>
  )
}
