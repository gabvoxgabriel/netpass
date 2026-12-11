import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isAdminRole } from '@/types'
import { useAuth } from './AuthContext'
import { loginSchema, type LoginFormValues } from './schemas'

function getSafeReturnPath(state: unknown): string | null {
  const raw = (state as { from?: unknown } | null)?.from
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw
  }
  return null
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const returnPath = getSafeReturnPath(location.state)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null)
    try {
      const session = await login(values)
      const defaultDestination = isAdminRole(session.user.role) ? '/admin' : '/app/dashboard'
      const safeTarget =
        returnPath &&
        !returnPath.startsWith('//') &&
        (isAdminRole(session.user.role) || !returnPath.startsWith('/admin'))
          ? returnPath
          : defaultDestination
      navigate(safeTarget, { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in right now.')
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-10 sm:py-14">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link to="/" className="inline-flex">
            <BrandMark />
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy">
            Sign in to NETPASS
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Access your purchased INTECU vouchers or continue to checkout.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Account credentials</CardTitle>
            <CardDescription>Enter the email and password for your NETPASS account.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {serverError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@student.oauife.edu.ng"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email')}
                />
                {errors.email && (
                  <p className="text-xs font-medium text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                {errors.password && (
                  <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              New to NETPASS?{' '}
              <Link
                to="/register"
                state={returnPath ? { from: returnPath } : undefined}
                className="font-semibold text-primary hover:underline"
              >
                Create a student account
              </Link>
            </p>
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
