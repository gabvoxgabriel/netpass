import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { authService } from '@/services'
import { clearPersistedAuthStorage } from '@/services/auth.service'
import {
  isAdminRole,
  type AuthSession,
  type AuthUser,
  type ForgotPasswordPayload,
  type LoginCredentials,
  type RegisterCredentials,
  type UserRole,
} from '@/types'

interface SignOutOptions {
  redirectTo?: string
  state?: unknown
}

interface AuthContextValue {
  session: AuthSession | null
  user: AuthUser | null
  profile: AuthUser | null
  role: UserRole | null
  isLoading: boolean
  isAuthenticated: boolean
  isPasswordRecovery: boolean
  isAdmin: boolean
  isOwner: boolean
  login: (credentials: LoginCredentials) => Promise<AuthSession>
  register: (
    credentials: RegisterCredentials,
  ) => Promise<{ session: AuthSession | null; requiresConfirmation: boolean }>
  requestPasswordReset: (payload: ForgotPasswordPayload) => Promise<void>
  updatePassword: (newPassword: string) => Promise<void>
  signOut: (options?: SignOutOptions) => Promise<void>
  logout: (options?: SignOutOptions) => Promise<void>
}

function hasRecoveryUrlIndicator(): boolean {
  if (typeof window === 'undefined') return false
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  if (hashParams.get('type') === 'recovery') return true
  const searchParams = new URLSearchParams(window.location.search)
  if (searchParams.get('type') === 'recovery') return true
  return false
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [session, setSession] = useState<AuthSession | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [profile, setProfile] = useState<AuthUser | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    hasRecoveryUrlIndicator(),
  )
  const authVersionRef = useRef(0)

  const applySessionState = useCallback((nextSession: AuthSession | null) => {
    if (!nextSession || !nextSession.user) {
      setSession(null)
      setUser(null)
      setProfile(null)
      setRole(null)
      return
    }
    setSession(nextSession)
    setUser(nextSession.user)
    setProfile(nextSession.user)
    setRole(nextSession.user.role)
  }, [])

  useEffect(() => {
    let active = true
    const initVersion = authVersionRef.current

    authService
      .getCurrentSession()
      .then((initialSession) => {
        if (active && authVersionRef.current === initVersion) {
          applySessionState(initialSession)
        }
      })
      .catch(() => {
        if (active && authVersionRef.current === initVersion) {
          applySessionState(null)
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    const unsubscribe = authService.subscribe(
      (nextSession) => {
        authVersionRef.current += 1
        applySessionState(nextSession)
        if (!nextSession) {
          setIsPasswordRecovery(false)
          void queryClient.cancelQueries()
          queryClient.clear()
          clearPersistedAuthStorage()
        }
      },
      {
        onPasswordRecovery: () => {
          setIsPasswordRecovery(true)
          if (typeof window !== 'undefined' && window.location.pathname !== '/reset-password') {
            navigate('/reset-password', { replace: true })
          }
        },
      },
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [applySessionState, navigate, queryClient])

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      authVersionRef.current += 1
      const next = await authService.login(credentials)
      applySessionState(next)
      return next
    },
    [applySessionState],
  )

  const register = useCallback(
    async (credentials: RegisterCredentials) => {
      authVersionRef.current += 1
      const result = await authService.register(credentials)
      if (result.session) {
        applySessionState(result.session)
      }
      return result
    },
    [applySessionState],
  )

  const requestPasswordReset = useCallback(async (payload: ForgotPasswordPayload) => {
    await authService.requestPasswordReset(payload)
  }, [])

  const updatePassword = useCallback(async (newPassword: string) => {
    await authService.updatePassword(newPassword)
  }, [])

  const signOut = useCallback(
    async (options?: SignOutOptions) => {
      authVersionRef.current += 1
      try {
        // 1. Revoke Supabase / mock session and broadcast sign-out to all open tabs.
        await authService.signOut()
      } finally {
        // 2. Immediately reset all React auth state so no stale identity can remain rendered.
        setIsPasswordRecovery(false)
        applySessionState(null)
        // 3. Purge TanStack Query cache and any persisted auth/mock keys in browser storage.
        void queryClient.cancelQueries()
        queryClient.clear()
        clearPersistedAuthStorage()
        // 4. Redirect directly to /login replacing history so Back does not re-enter /app/*.
        navigate(options?.redirectTo ?? '/login', {
          replace: true,
          state: options?.state,
        })
      }
    },
    [applySessionState, navigate, queryClient],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      role,
      isLoading,
      isAuthenticated: Boolean(session && user),
      isPasswordRecovery,
      isAdmin: isAdminRole(role),
      isOwner: role === 'owner',
      login,
      register,
      requestPasswordReset,
      updatePassword,
      signOut,
      logout: signOut,
    }),
    [
      session,
      user,
      profile,
      role,
      isLoading,
      isPasswordRecovery,
      login,
      register,
      requestPasswordReset,
      updatePassword,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.')
  }
  return ctx
}
