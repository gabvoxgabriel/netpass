import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  Loader2,
  Lock,
  Mail,
  User,
  X,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { isAdminRole } from '@/types'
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
import {
  loginSchema,
  registerSchema,
  type LoginFormValues,
  type RegisterFormValues,
} from './schemas'

const REMEMBERED_EMAIL_KEY = 'netpass_remembered_email'

interface AuthLocationState {
  from?: unknown
  passwordUpdated?: boolean
  toastMessage?: string
}

function getSafeReturnPath(state: unknown): string | null {
  const raw = (state as AuthLocationState | null)?.from
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw
  }
  return null
}

function readRememberedEmail(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? ''
  } catch {
    return ''
  }
}

export function AuthFlipCardPage() {
  const { login, register: registerAccount } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const locationState = location.state as AuthLocationState | null
  const returnPath = getSafeReturnPath(locationState)
  const isFlipped = location.pathname === '/register'

  // Trigger subtle physical scale-and-lift micro-motion only when flipping after initial mount
  const prevFlippedRef = useRef(isFlipped)
  const [flipPulse, setFlipPulse] = useState(0)

  useEffect(() => {
    if (prevFlippedRef.current !== isFlipped) {
      prevFlippedRef.current = isFlipped
      setFlipPulse((count) => count + 1)
    }
  }, [isFlipped])

  // Password-updated toast/banner message passed from /reset-password
  const [toastMessage, setToastMessage] = useState<string | null>(() => {
    if (locationState?.toastMessage) return locationState.toastMessage
    if (locationState?.passwordUpdated) {
      return 'Password updated. Please sign in with your new password.'
    }
    return null
  })

  // Capture any incoming toast state on route updates and clean it from history state
  useEffect(() => {
    const incoming =
      locationState?.toastMessage ??
      (locationState?.passwordUpdated
        ? 'Password updated. Please sign in with your new password.'
        : null)

    if (incoming) {
      setToastMessage(incoming)
      navigate(location.pathname, {
        replace: true,
        state: returnPath ? { from: returnPath } : null,
      })
    }
  }, [location.pathname, locationState, navigate, returnPath])

  // Auto-dismiss floating toast after 8 seconds
  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => {
      setToastMessage(null)
    }, 8000)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  // Login form state
  const initialRememberedEmail = readRememberedEmail()
  const [rememberMe, setRememberMe] = useState<boolean>(true)
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [loginServerError, setLoginServerError] = useState<string | null>(null)

  // Register form state
  const [showRegisterPassword, setShowRegisterPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [registerServerError, setRegisterServerError] = useState<string | null>(null)
  const [accountCreatedNotice, setAccountCreatedNotice] = useState(false)

  // Dynamic card height tracking for both 3D faces so nothing ever clips or overflows
  const frontFaceRef = useRef<HTMLDivElement | null>(null)
  const backFaceRef = useRef<HTMLDivElement | null>(null)
  const [frontHeight, setFrontHeight] = useState<number | null>(null)
  const [backHeight, setBackHeight] = useState<number | null>(null)

  const measureFaces = useCallback(() => {
    if (frontFaceRef.current) {
      setFrontHeight(frontFaceRef.current.offsetHeight)
    }
    if (backFaceRef.current) {
      setBackHeight(backFaceRef.current.offsetHeight)
    }
  }, [])

  useLayoutEffect(() => {
    measureFaces()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measureFaces)
      return () => window.removeEventListener('resize', measureFaces)
    }

    const observer = new ResizeObserver(() => {
      measureFaces()
    })

    if (frontFaceRef.current) observer.observe(frontFaceRef.current)
    if (backFaceRef.current) observer.observe(backFaceRef.current)

    return () => observer.disconnect()
  }, [measureFaces])

  // Keep the hidden 3D face non-interactive for keyboard focus & assistive tech
  useEffect(() => {
    const frontEl = frontFaceRef.current as (HTMLDivElement & { inert?: boolean }) | null
    const backEl = backFaceRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (frontEl) frontEl.inert = isFlipped
    if (backEl) backEl.inert = !isFlipped
  }, [isFlipped])

  const activeHeight = isFlipped ? backHeight : frontHeight

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: initialRememberedEmail,
      password: '',
    },
  })

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      matricNumber: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  const registerPasswordValue = registerForm.watch('password')

  const switchMode = useCallback(
    (target: 'login' | 'register') => {
      const targetPath = target === 'register' ? '/register' : '/login'
      if (location.pathname === targetPath) return
      setLoginServerError(null)
      setRegisterServerError(null)
      navigate(targetPath, {
        replace: true,
        state: returnPath ? { from: returnPath } : undefined,
      })
    },
    [location.pathname, navigate, returnPath],
  )

  const onLoginSubmit = async (values: LoginFormValues) => {
    setLoginServerError(null)
    try {
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, values.email.trim())
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
        }
      } catch {
        // Ignore storage errors in restricted browsing modes
      }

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
      setLoginServerError(err instanceof Error ? err.message : 'Unable to sign in right now.')
    }
  }

  const onRegisterSubmit = async (values: RegisterFormValues) => {
    setRegisterServerError(null)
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
      setRegisterServerError(
        err instanceof Error ? err.message : 'Unable to create your account.',
      )
    }
  }

  const liftClass =
    flipPulse === 0 ? '' : flipPulse % 2 === 1 ? 'is-lifting-a' : 'is-lifting-b'

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-3.5 py-8 sm:px-4 sm:py-12">
      <AuthAmbientBackdrop />

      {/* Floating Success Toast (e.g. after password reset) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-3.5 top-16 z-50 w-[calc(100vw-1.75rem)] max-w-sm animate-in fade-in slide-in-from-top-2 duration-300 sm:right-6 sm:top-20"
        >
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200/90 bg-white/95 p-4 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.14)] ring-1 ring-emerald-100 backdrop-blur-md">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0f172a]">Password Updated</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{toastMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="w-full max-w-[448px] space-y-5">
        {/* Brand Header */}
        <AuthBrandHeader
          title={isFlipped ? 'Create your student account' : 'Sign in to NETPASS'}
          subtitle={
            isFlipped
              ? 'Save and retrieve your INTECU vouchers securely anytime.'
              : 'Access your purchased INTECU vouchers or continue to checkout.'
          }
        />

        {/* Sleek Segmented Control with Animated Sliding White Pill */}
        <div className="mx-auto w-full max-w-[320px]">
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="relative grid grid-cols-2 rounded-xl border border-slate-200/90 bg-slate-100/90 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]"
          >
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm ring-1 ring-slate-200/70 transition-transform duration-300 ease-out',
                isFlipped ? 'translate-x-full' : 'translate-x-0',
              )}
            />
            <button
              type="button"
              role="tab"
              aria-selected={!isFlipped}
              onClick={() => switchMode('login')}
              className={cn(
                'relative z-10 rounded-lg py-2 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40',
                !isFlipped
                  ? 'font-semibold text-[#0f172a]'
                  : 'font-medium text-slate-500 hover:text-slate-800',
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isFlipped}
              onClick={() => switchMode('register')}
              className={cn(
                'relative z-10 rounded-lg py-2 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40',
                isFlipped
                  ? 'font-semibold text-[#0f172a]'
                  : 'font-medium text-slate-500 hover:text-slate-800',
              )}
            >
              Sign Up
            </button>
          </div>
        </div>

        {/* 3D Flip-Card Scene (perspective: 1200px + subtle lift micro-motion) */}
        <div className="auth-flip-scene w-full">
          <div className={cn('auth-flip-stage', liftClass)}>
            <div
              className={cn('auth-flip-inner', isFlipped && 'is-flipped')}
              style={activeHeight ? { height: `${activeHeight}px` } : { minHeight: '450px' }}
            >
              {/* ==================== FRONT FACE: SIGN IN ==================== */}
              <div
                ref={frontFaceRef}
                aria-hidden={isFlipped}
                className={cn(
                  'auth-flip-face auth-flip-face-front',
                  isFlipped ? 'pointer-events-none' : 'pointer-events-auto',
                )}
              >
                <div className={AUTH_CARD_SURFACE_CLASS}>
                  <AuthCardAccentBar />

                  <div className="p-5 sm:p-7">
                    <div className="mb-5">
                      <h2 className="text-base font-semibold tracking-tight text-[#0f172a]">
                        Welcome back
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Enter your email and password to continue.
                      </p>
                    </div>

                    {toastMessage && (
                      <Alert variant="success" className="mb-4 rounded-xl">
                        <CheckCircle2 className="h-4 w-4" />
                        <AlertDescription>{toastMessage}</AlertDescription>
                      </Alert>
                    )}

                    <form
                      onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                      className="space-y-4"
                      noValidate
                    >
                      {loginServerError && (
                        <Alert variant="destructive" className="rounded-xl">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription>{loginServerError}</AlertDescription>
                        </Alert>
                      )}

                      <div className="space-y-1.5">
                        <Label htmlFor="login-email" className="text-xs font-semibold text-[#0f172a]">
                          Email address
                        </Label>
                        <div className="group relative">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                          <Input
                            id="login-email"
                            type="email"
                            autoComplete="email"
                            placeholder="name@student.oauife.edu.ng"
                            aria-invalid={Boolean(loginForm.formState.errors.email)}
                            className={AUTH_INPUT_CLASS}
                            {...loginForm.register('email')}
                          />
                        </div>
                        {loginForm.formState.errors.email && (
                          <p className="text-xs font-medium text-destructive">
                            {loginForm.formState.errors.email.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="login-password"
                          className="text-xs font-semibold text-[#0f172a]"
                        >
                          Password
                        </Label>
                        <div className="group relative">
                          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                          <Input
                            id="login-password"
                            type={showLoginPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            aria-invalid={Boolean(loginForm.formState.errors.password)}
                            className={cn(AUTH_INPUT_CLASS, 'pr-11')}
                            {...loginForm.register('password')}
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-[#0f172a]"
                          >
                            {showLoginPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        {loginForm.formState.errors.password && (
                          <p className="text-xs font-medium text-destructive">
                            {loginForm.formState.errors.password.message}
                          </p>
                        )}
                      </div>

                      {/* Remember me + Forgot password row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <label
                          htmlFor="login-remember-me"
                          className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-slate-600 transition-colors hover:text-[#0f172a]"
                        >
                          <input
                            id="login-remember-me"
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-[#2563eb] accent-[#2563eb] focus:ring-2 focus:ring-blue-600/20"
                          />
                          Remember me
                        </label>

                        <Link
                          to="/forgot-password"
                          className="text-xs font-semibold text-[#2563eb] transition-colors hover:text-[#1d4ed8] hover:underline"
                        >
                          Forgot password?
                        </Link>
                      </div>

                      <Button
                        type="submit"
                        className={AUTH_PRIMARY_BUTTON_CLASS}
                        disabled={loginForm.formState.isSubmitting}
                      >
                        {loginForm.formState.isSubmitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Signing in...
                          </>
                        ) : (
                          <>
                            Sign In
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    </form>

                    <div className="mt-6 border-t border-slate-100 pt-4 text-center">
                      <p className="text-sm text-slate-500">
                        Don&apos;t have an account?{' '}
                        <button
                          type="button"
                          onClick={() => switchMode('register')}
                          className="font-semibold text-[#2563eb] transition-colors hover:text-[#1d4ed8] hover:underline"
                        >
                          Sign Up
                        </button>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* ==================== BACK FACE: SIGN UP ==================== */}
              <div
                ref={backFaceRef}
                aria-hidden={!isFlipped}
                className={cn(
                  'auth-flip-face auth-flip-face-back',
                  isFlipped ? 'pointer-events-auto' : 'pointer-events-none',
                )}
              >
                <div className={AUTH_CARD_SURFACE_CLASS}>
                  <AuthCardAccentBar />

                  <div className="p-5 sm:p-7">
                    <div className="mb-5">
                      <h2 className="text-base font-semibold tracking-tight text-[#0f172a]">
                        Student registration
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Your INTECU vouchers are stored inside your dashboard for instant access.
                      </p>
                    </div>

                    {accountCreatedNotice ? (
                      <div className="space-y-4">
                        <Alert variant="success" className="rounded-xl">
                          <CheckCircle2 className="h-4 w-4" />
                          <AlertTitle>Account registration submitted</AlertTitle>
                          <AlertDescription>
                            Your account has been created. Sign in once your account activation is
                            complete to purchase and view vouchers in NETPASS.
                          </AlertDescription>
                        </Alert>
                        <Button
                          type="button"
                          onClick={() => {
                            setAccountCreatedNotice(false)
                            switchMode('login')
                          }}
                          className={AUTH_PRIMARY_BUTTON_CLASS}
                        >
                          Continue to Sign In
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <form
                        onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                        className="space-y-3.5"
                        noValidate
                      >
                        {registerServerError && (
                          <Alert variant="destructive" className="rounded-xl">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>{registerServerError}</AlertDescription>
                          </Alert>
                        )}

                        <div className="space-y-1.5">
                          <Label
                            htmlFor="register-fullName"
                            className="text-xs font-semibold text-[#0f172a]"
                          >
                            Full Name
                          </Label>
                          <div className="group relative">
                            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                            <Input
                              id="register-fullName"
                              autoComplete="name"
                              placeholder="e.g. Adebayo Ojo"
                              aria-invalid={Boolean(registerForm.formState.errors.fullName)}
                              className={AUTH_INPUT_CLASS}
                              {...registerForm.register('fullName')}
                            />
                          </div>
                          {registerForm.formState.errors.fullName && (
                            <p className="text-xs font-medium text-destructive">
                              {registerForm.formState.errors.fullName.message}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label
                            htmlFor="register-matricNumber"
                            className="text-xs font-semibold text-[#0f172a]"
                          >
                            Matric Number{' '}
                            <span className="font-normal text-slate-400">(optional)</span>
                          </Label>
                          <div className="group relative">
                            <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                            <Input
                              id="register-matricNumber"
                              placeholder="e.g. CSC/2021/042"
                              aria-invalid={Boolean(registerForm.formState.errors.matricNumber)}
                              className={AUTH_INPUT_CLASS}
                              {...registerForm.register('matricNumber')}
                            />
                          </div>
                          {registerForm.formState.errors.matricNumber && (
                            <p className="text-xs font-medium text-destructive">
                              {registerForm.formState.errors.matricNumber.message}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label
                            htmlFor="register-email"
                            className="text-xs font-semibold text-[#0f172a]"
                          >
                            Email address
                          </Label>
                          <div className="group relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                            <Input
                              id="register-email"
                              type="email"
                              autoComplete="email"
                              placeholder="name@student.oauife.edu.ng"
                              aria-invalid={Boolean(registerForm.formState.errors.email)}
                              className={AUTH_INPUT_CLASS}
                              {...registerForm.register('email')}
                            />
                          </div>
                          {registerForm.formState.errors.email && (
                            <p className="text-xs font-medium text-destructive">
                              {registerForm.formState.errors.email.message}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label
                            htmlFor="register-password"
                            className="text-xs font-semibold text-[#0f172a]"
                          >
                            Password
                          </Label>
                          <div className="group relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                            <Input
                              id="register-password"
                              type={showRegisterPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              placeholder="At least 8 characters"
                              aria-invalid={Boolean(registerForm.formState.errors.password)}
                              className={cn(AUTH_INPUT_CLASS, 'pr-11')}
                              {...registerForm.register('password')}
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegisterPassword((prev) => !prev)}
                              aria-label={showRegisterPassword ? 'Hide password' : 'Show password'}
                              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-[#0f172a]"
                            >
                              {showRegisterPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          <PasswordStrengthIndicator password={registerPasswordValue} />
                          {registerForm.formState.errors.password && (
                            <p className="text-xs font-medium text-destructive">
                              {registerForm.formState.errors.password.message}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label
                            htmlFor="register-confirmPassword"
                            className="text-xs font-semibold text-[#0f172a]"
                          >
                            Confirm Password
                          </Label>
                          <div className="group relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#2563eb]" />
                            <Input
                              id="register-confirmPassword"
                              type={showConfirmPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              placeholder="Re-enter your password"
                              aria-invalid={Boolean(registerForm.formState.errors.confirmPassword)}
                              className={cn(AUTH_INPUT_CLASS, 'pr-11')}
                              {...registerForm.register('confirmPassword')}
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword((prev) => !prev)}
                              aria-label={
                                showConfirmPassword
                                  ? 'Hide confirm password'
                                  : 'Show confirm password'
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
                          {registerForm.formState.errors.confirmPassword && (
                            <p className="text-xs font-medium text-destructive">
                              {registerForm.formState.errors.confirmPassword.message}
                            </p>
                          )}
                        </div>

                        <Button
                          type="submit"
                          className={cn(AUTH_PRIMARY_BUTTON_CLASS, 'mt-1')}
                          disabled={registerForm.formState.isSubmitting}
                        >
                          {registerForm.formState.isSubmitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Creating account...
                            </>
                          ) : (
                            <>
                              Create Account
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </Button>
                      </form>
                    )}

                    <div className="mt-5 border-t border-slate-100 pt-4 text-center">
                      <p className="text-sm text-slate-500">
                        Already have an account?{' '}
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="font-semibold text-[#2563eb] transition-colors hover:text-[#1d4ed8] hover:underline"
                        >
                          Sign In
                        </button>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Subtle Trust Footer */}
        <AuthTrustFooter />
      </div>
    </div>
  )
}
