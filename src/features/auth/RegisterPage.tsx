import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from './AuthContext'
import { registerSchema, type RegisterFormValues } from './schemas'

function getSafeReturnPath(state: unknown): string | null {
  const raw = (state as { from?: unknown } | null)?.from
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw
  }
  return null
}

export function RegisterPage() {
  const { register: registerAccount } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const returnPath = getSafeReturnPath(location.state)
  const [serverError, setServerError] = useState<string | null>(null)
  const [accountCreatedNotice, setAccountCreatedNotice] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      matricNumber: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null)
    try {
      const result = await registerAccount({
        fullName: values.fullName,
        matricNumber: values.matricNumber || undefined,
        email: values.email,
        password: values.password,
      })
      if (result.requiresConfirmation || !result.session) {
        setAccountCreatedNotice(true)
        return
      }
      const safeTarget =
        returnPath && !returnPath.startsWith('/admin') ? returnPath : '/app/dashboard'
      navigate(safeTarget, { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to create your account.')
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
            Create your student account
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Purchased INTECU vouchers are stored securely inside your NETPASS account for instant
            retrieval anytime.
          </p>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Student details</CardTitle>
            <CardDescription>
              All fields are validated before submission. Vouchers are accessed directly in your
              dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {accountCreatedNotice ? (
              <div className="space-y-4">
                <Alert variant="success">
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>Account registration submitted</AlertTitle>
                  <AlertDescription>
                    Your account has been created. Sign in once your account activation is complete
                    to purchase and view vouchers in NETPASS.
                  </AlertDescription>
                </Alert>
                <Button asChild className="w-full">
                  <Link to="/login" state={returnPath ? { from: returnPath } : undefined}>
                    Continue to Sign in
                  </Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {serverError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{serverError}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input
                    id="fullName"
                    autoComplete="name"
                    placeholder="e.g. Adebayo Ojo"
                    aria-invalid={Boolean(errors.fullName)}
                    {...register('fullName')}
                  />
                  {errors.fullName && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.fullName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="matricNumber">
                    Matric number <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="matricNumber"
                    placeholder="e.g. CSC/2021/042"
                    aria-invalid={Boolean(errors.matricNumber)}
                    {...register('matricNumber')}
                  />
                  {errors.matricNumber && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.matricNumber.message}
                    </p>
                  )}
                </div>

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
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    aria-invalid={Boolean(errors.password)}
                    {...register('password')}
                  />
                  {errors.password && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    {...register('confirmPassword')}
                  />
                  {errors.confirmPassword && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    <>
                      Create account
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            <p className="mt-5 text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link
                to="/login"
                state={returnPath ? { from: returnPath } : undefined}
                className="font-semibold text-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
