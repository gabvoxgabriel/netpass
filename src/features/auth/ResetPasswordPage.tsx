import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuth } from './AuthContext'
import {
  AUTH_CARD_SURFACE_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BUTTON_CLASS,
  AuthAmbientBackdrop,
  AuthBrandHeader,
  AuthCardAccentBar,
  AuthTrustFooter,
  PasswordStrengthIndicator,
} from './AuthUiParts'
import { resetPasswordSchema, type ResetPasswordFormValues } from './schemas'

function getRecoveryUrlError(): string | null {
  if (typeof window === 'undefined') return null
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const searchParams = new URLSearchParams(window.location.search)
  const errorDescription =
    hashParams.get('error_description') ?? searchParams.get('error_description')
  const errorCode = hashParams.get('error_code') ?? searchParams.get('error_code')
  const error = hashParams.get('error') ?? searchParams.get('error')

  if (errorDescription) {
    return errorDescription.replace(/\+/g, ' ')
  }
  if (errorCode === 'otp_expired') {
    return 'This password reset link has expired. Please request a fresh reset link.'
  }
  if (error) {
    return 'This password reset link is invalid or has already been used.'
  }
  return null
}

export function ResetPasswordPage() {
  const { isAuthenticated, isPasswordRecovery, isLoading, updatePassword, signOut } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [checkingRecoverySession, setCheckingRecoverySession] = useState(!env.useMockAdapter)
  const [hasRawSupabaseSession, setHasRawSupabaseSession] = useState(false)

  const urlError = useMemo(() => getRecoveryUrlError(), [])

  useEffect(() => {
    if (env.useMockAdapter) {
      setCheckingRecoverySession(false)
      return
    }

    let active = true
    const supabase = getSupabaseClient()
    if (!supabase) {
      setCheckingRecoverySession(false)
      return
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) {
          setHasRawSupabaseSession(Boolean(data.session))
        }
      })
      .catch(() => {
        if (active) {
          setHasRawSupabaseSession(false)
        }
      })
      .finally(() => {
        if (active) {
          setCheckingRecoverySession(false)
        }
      })

    const { data } = supabase.auth.onAuthStateChange((event, sbSession) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY' || sbSession) {
        setHasRawSupabaseSession(true)
        setCheckingRecoverySession(false)
      } else if (event === 'SIGNED_OUT') {
        setHasRawSupabaseSession(false)
      }
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  })

  const passwordValue = watch('password')

  const isVerifying = !urlError && (isLoading || checkingRecoverySession)
  const canResetPassword =
    !urlError &&
    (env.useMockAdapter || isAuthenticated || isPasswordRecovery || hasRawSupabaseSession)

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null)
    try {
      await updatePassword(values.password)
      await signOut({
        redirectTo: '/login',
        state: {
          passwordUpdated: true,
          toastMessage: 'Password updated. Please sign in with your new password.',
        },
      })
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : 'Unable to update your password right now. Please try again.',
      )
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-3.5 py-8 sm:px-4 sm:py-12">
      <AuthAmbientBackdrop />

      <div className="w-full max-w-[448px] space-y-5">
        <AuthBrandHeader
          title="Set New Password"
          subtitle="Choose a strong new password to secure your NETPASS account."
        />

        <div className={AUTH_CARD_SURFACE_CLASS}>
          <AuthCardAccentBar />

          <div className="p-5 sm:p-7">
            {isVerifying ? (
              <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-[#2563eb]">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0f172a]">
                    Verifying your recovery link...
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Please wait while we prepare your secure password reset session.
                  </p>
                </div>
              </div>
            ) : !canResetPassword ? (
              <div className="space-y-5">
                <Alert variant="destructive" className="rounded-xl">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Reset link invalid or expired</AlertTitle>
                  <AlertDescription>
                    {urlError ??
                      'Your password recovery session has expired or the link was already used. Request a new reset email to continue.'}
                  </AlertDescription>
                </Alert>

                <div className="space-y-2.5">
                  <Button asChild className={AUTH_PRIMARY_BUTTON_CLASS}>
                    <Link to="/forgot-password">
                      <KeyRound className="h-4 w-4" />
                      Request a new reset link
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 w-full rounded-xl border-slate-200 font-medium text-[#0f172a] hover:bg-slate-50"
                  >
                    <Link to="/login">
                      <ArrowLeft className="h-4 w-4" />
                      Back to Sign In
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="flex items-start gap-3 rounded-xl border border-blue-100/90 bg-blue-50/70 px-3.5 py-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2563eb]/10 text-[#2563eb]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    Recovery session verified. After updating your password, you&apos;ll be signed
                    out and redirected to sign in fresh.
                  </p>
                </div>

                {serverError && (
                  <Alert variant="destructive" className="rounded-xl">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{serverError}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label
                    htmlFor="new-password"
                    className="text-xs font-semibold text-[#0f172a]"
                  >
                    New Password
                  </Label>
                  <div className="group relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                    <Input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      aria-invalid={Boolean(errors.password)}
                      className={cn(AUTH_INPUT_CLASS, 'pr-11')}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-[#0f172a]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <PasswordStrengthIndicator password={passwordValue} />
                  {errors.password && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="confirm-new-password"
                    className="text-xs font-semibold text-[#0f172a]"
                  >
                    Confirm Password
                  </Label>
                  <div className="group relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                    <Input
                      id="confirm-new-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your new password"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      className={cn(AUTH_INPUT_CLASS, 'pr-11')}
                      {...register('confirmPassword')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-[#0f172a]"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className={cn(AUTH_PRIMARY_BUTTON_CLASS, 'mt-2')}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating password...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      Update Password
                    </>
                  )}
                </Button>

                <div className="border-t border-slate-100 pt-4 text-center">
                  <button
                    type="button"
                    onClick={() => void signOut({ redirectTo: '/login' })}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-[#0f172a]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Cancel and return to Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <AuthTrustFooter />
      </div>
    </div>
  )
}
