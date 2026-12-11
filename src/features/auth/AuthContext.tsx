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

interface AuthContextValue {
  session: AuthSession | null
  user: AuthUser | null
  profile: AuthUser | null
  role: UserRole | null
  isLoading: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  isOwner: boolean
  login: (credentials: LoginCredentials) => Promise<AuthSession>
  register: (
    credentials: RegisterCredentials,
  ) => Promise<{ session: AuthSession | null; requiresConfirmation: boolean }>
  requestPasswordReset: (payload: ForgotPasswordPayload) => Promise<void>
  signOut: () => Promise<void>
  logout: () => Promise<void>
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

    const unsubscribe = authService.subscribe((nextSession) => {
      authVersionRef.current += 1
      applySessionState(nextSession)
      if (!nextSession) {
        void queryClient.cancelQueries()
        queryClient.clear()
        clearPersistedAuthStorage()
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [applySessionState, queryClient])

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

  const signOut = useCallback(async () => {
    authVersionRef.current += 1
    try {
      // 1. Revoke Supabase / mock session and broadcast sign-out to all open tabs.
      await authService.signOut()
    } finally {
      // 2. Immediately reset all React auth state so no stale identity can remain rendered.
      applySessionState(null)
      // 3. Purge TanStack Query cache and any persisted auth/mock keys in browser storage.
      void queryClient.cancelQueries()
      queryClient.clear()
      clearPersistedAuthStorage()
      // 4. Redirect directly to /login replacing history so Back does not re-enter /app/*.
      navigate('/login', { replace: true })
    }
  }, [applySessionState, navigate, queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      role,
      isLoading,
      isAuthenticated: Boolean(session && user),
      isAdmin: isAdminRole(role),
      isOwner: role === 'owner',
      login,
      register,
      requestPasswordReset,
      signOut,
      logout: signOut,
    }),
    [session, user, profile, role, isLoading, login, register, requestPasswordReset, signOut],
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
