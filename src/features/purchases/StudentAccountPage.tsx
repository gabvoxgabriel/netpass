import { useState } from 'react'
import { Lock, LogOut, ShieldCheck, UserCircle2 } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { RoleBadge } from '@/components/StatusBadge'
import { ViewSwitcher } from '@/components/ViewSwitcher'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDate } from '@/lib/format'

export function StudentAccountPage() {
  const { user, isAdmin, signOut } = useAuth()
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleSignOut = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      await signOut()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account"
        description="Your NETPASS profile details, security protections, and session controls."
      />

      <div className="grid gap-6 md:grid-cols-12">
        <Card className="md:col-span-7">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <UserCircle2 className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">Profile Information</CardTitle>
              </div>
              {user && <RoleBadge role={user.role} />}
            </div>
            <CardDescription>
              Account role and permissions are assigned strictly by the backend.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-3 text-sm">
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <dt className="text-muted-foreground">Full name</dt>
                <dd className="font-medium text-navy">{user?.fullName ?? '—'}</dd>
              </div>
              <Separator />
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <dt className="text-muted-foreground">Email address</dt>
                <dd className="font-medium text-navy">{user?.email ?? '—'}</dd>
              </div>
              <Separator />
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <dt className="text-muted-foreground">Matric number</dt>
                <dd className="font-mono text-xs font-medium text-navy">
                  {user?.matricNumber || 'Not provided'}
                </dd>
              </div>
              <Separator />
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <dt className="text-muted-foreground">Member since</dt>
                <dd className="text-foreground">{formatDate(user?.createdAt)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4 md:col-span-5">
          {isAdmin && (
            <Card className="border-navy/20">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4.5 w-4.5 text-navy" />
                  Workspace Switcher
                </CardTitle>
                <CardDescription>
                  Switch between the Student Dashboard and Administrator Dashboard without changing
                  your role or session.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ViewSwitcher role={user?.role} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-4 w-4 text-primary" />
                Session &amp; Voucher Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Your purchased INTECU voucher usernames and passwords are retrieved on demand from
                the server and never stored in browser local storage or offline caches. Signing out
                clears all in-memory account data immediately.
              </p>
              <Button
                type="button"
                variant="destructive"
                disabled={isSigningOut}
                className="w-full"
                onClick={() => void handleSignOut()}
              >
                <LogOut className="h-4 w-4" />
                {isSigningOut ? 'Signing out...' : 'Sign out of NETPASS'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
