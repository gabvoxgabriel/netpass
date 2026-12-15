import type { User } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { MOCK_USERS } from '@/mocks/data'
import { mockStore } from '@/mocks/store'
import type {
  AuthSession,
  AuthUser,
  ForgotPasswordPayload,
  LoginCredentials,
  RegisterCredentials,
  UserRole,
} from '@/types'

const AUTH_BROADCAST_CHANNEL = 'netpass-auth-sync'
const AUTH_SIGNOUT_STORAGE_KEY = 'netpass-auth-signed-out'
const TAB_INSTANCE_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab_${Date.now()}_${Math.random().toString(36).slice(2)}`
const AUTH_STORAGE_KEY_PATTERNS = [
  /^sb-[a-z0-9_-]+-auth-token/i,
  /^supabase\.auth\./i,
  /^netpass[-_.]?(auth|session|mock|user|profile|role)/i,
]

let authEpoch = 0

function isAuthStorageKey(key: string): boolean {
  return AUTH_STORAGE_KEY_PATTERNS.some((pattern) => pattern.test(key))
}

function purgeStorage(storage: Storage | undefined): void {
  if (!storage) return
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key && isAuthStorageKey(key)) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key)
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
}

export function clearPersistedAuthStorage(): void {
  if (typeof window === 'undefined') return
  purgeStorage(window.localStorage)
  purgeStorage(window.sessionStorage)
}

function broadcastSignedOutAcrossTabs(): void {
  if (typeof window === 'undefined') return

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL)
      channel.postMessage({ type: 'SIGNED_OUT', senderId: TAB_INSTANCE_ID, ts: Date.now() })
      channel.close()
    }
  } catch {
    // Non-fatal cross-tab broadcast fallback
  }

  try {
    window.localStorage.setItem(AUTH_SIGNOUT_STORAGE_KEY, String(Date.now()))
    window.localStorage.removeItem(AUTH_SIGNOUT_STORAGE_KEY)
  } catch {
    // Non-fatal storage event fallback
  }
}

function normalizeRole(raw: unknown): UserRole {
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase()
    if (normalized === 'owner' || normalized === 'admin' || normalized === 'student') {
      return normalized
    }
  }
  return 'student'
}

function pickHighestRole(rows: Array<{ role?: unknown }>): UserRole {
  const roles = rows.map((row) => normalizeRole(row.role))
  if (roles.includes('owner')) return 'owner'
  if (roles.includes('admin')) return 'admin'
  return 'student'
}

/**
 * Fetches authoritative role from `public.user_roles` where `user_id = auth.uid()`.
 * Defaults to `'student'` ONLY when no row exists for the authenticated user.
 * Role NEVER comes from user-editable `user_metadata` or browser storage.
 */
async function fetchAuthoritativeUserRole(userId: string): Promise<UserRole> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    throw new Error('Authentication service is not configured.')
  }

  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message || 'Unable to verify account role.')
  }

  if (!data || data.length === 0) {
    return 'student'
  }

  return pickHighestRole(data as Array<{ role?: unknown }>)
}

/**
 * Resolves the authenticated Supabase user profile and authoritative backend role.
 */
async function resolveSupabaseUserProfile(sbUser: User): Promise<AuthUser> {
  const userId = sbUser.id
  const email = sbUser.email ?? ''
  const role = await fetchAuthoritativeUserRole(userId)

  const fullName =
    typeof sbUser.user_metadata?.full_name === 'string' && sbUser.user_metadata.full_name.trim()
      ? sbUser.user_metadata.full_name.trim()
      : email.split('@')[0] || 'Student'
  const matricNumber =
    typeof sbUser.user_metadata?.matric_number === 'string'
      ? sbUser.user_metadata.matric_number.trim() || null
      : null

  return {
    id: userId,
    email,
    fullName,
    matricNumber,
    role,
    createdAt: sbUser.created_at ?? new Date().toISOString(),
  }
}

export const authService = {
  async getCurrentSession(): Promise<AuthSession | null> {
    const epoch = authEpoch
    if (env.useMockAdapter) {
      return mockStore.session
    }

    const supabase = getSupabaseClient()
    if (!supabase) return null

    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session?.user || epoch !== authEpoch) {
      return null
    }

    const user = await resolveSupabaseUserProfile(data.session.user)
    if (epoch !== authEpoch) {
      return null
    }
    return { user, provider: 'supabase' }
  },

  async login(credentials: LoginCredentials): Promise<AuthSession> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You appear to be offline. Connect to the internet to sign in.')
    }

    if (env.useMockAdapter) {
      const normalizedEmail = credentials.email.trim().toLowerCase()
      const matched = Object.values(MOCK_USERS).find(
        (u) => u.email.toLowerCase() === normalizedEmail,
      )
      // In mock adapter mode, allow signing in with any valid email as a student preview user
      // or with one of the seeded role emails to inspect student/admin/owner UI separation.
      const resolvedUser: AuthUser = matched ?? {
        id: 'usr_student_01',
        email: normalizedEmail,
        fullName: normalizedEmail.split('@')[0].replace(/[._-]+/g, ' '),
        matricNumber: null,
        role: 'student',
        createdAt: new Date().toISOString(),
      }
      const session: AuthSession = { user: resolvedUser, provider: 'mock' }
      mockStore.setSession(session)
      return session
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Authentication backend is not configured.')
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: credentials.email.trim(),
      password: credentials.password,
    })

    if (error || !data.user) {
      throw new Error(error?.message || 'Unable to sign in. Please verify your email and password.')
    }

    const user = await resolveSupabaseUserProfile(data.user)
    return { user, provider: 'supabase' }
  },

  async register(credentials: RegisterCredentials): Promise<{
    session: AuthSession | null
    requiresConfirmation: boolean
  }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You appear to be offline. Connect to the internet to create an account.')
    }

    if (env.useMockAdapter) {
      const newUser: AuthUser = {
        id: `usr_${Date.now()}`,
        email: credentials.email.trim().toLowerCase(),
        fullName: credentials.fullName.trim(),
        matricNumber: credentials.matricNumber?.trim() || null,
        role: 'student',
        createdAt: new Date().toISOString(),
      }
      const session: AuthSession = { user: newUser, provider: 'mock' }
      mockStore.setSession(session)
      return { session, requiresConfirmation: false }
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Authentication backend is not configured.')
    }

    // TODO(backend): Backend trigger should create the corresponding `profiles` row
    // with role strictly forced to `student` (never trusting client input for roles).
    const { data, error } = await supabase.auth.signUp({
      email: credentials.email.trim(),
      password: credentials.password,
      options: {
        data: {
          full_name: credentials.fullName.trim(),
          matric_number: credentials.matricNumber?.trim() || null,
        },
      },
    })

    if (error) {
      throw new Error(error.message || 'Could not complete registration.')
    }

    if (!data.session || !data.user) {
      return { session: null, requiresConfirmation: true }
    }

    const user = await resolveSupabaseUserProfile(data.user)
    return {
      session: { user, provider: 'supabase' },
      requiresConfirmation: false,
    }
  },

  async requestPasswordReset(payload: ForgotPasswordPayload): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You appear to be offline. Connect to the internet to reset your password.')
    }

    if (env.useMockAdapter) {
      // Development preview no-op; does not leak whether an account exists.
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Authentication backend is not configured.')
    }

    // Confirm `${window.location.origin}/reset-password` is in Supabase Auth Redirect URLs.
    const { error } = await supabase.auth.resetPasswordForEmail(payload.email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    if (error) {
      throw new Error(error.message || 'Unable to process password reset request.')
    }
  },

  async updatePassword(newPassword: string): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You appear to be offline. Connect to the internet to update your password.')
    }

    if (env.useMockAdapter) {
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Authentication backend is not configured.')
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (error) {
      throw new Error(
        error.message || 'Unable to update your password. Please request a new reset link.',
      )
    }
  },

  async signOut(): Promise<void> {
    authEpoch += 1
    mockStore.setSession(null)

    if (!env.useMockAdapter) {
      const supabase = getSupabaseClient()
      if (supabase) {
        try {
          const { error } = await supabase.auth.signOut()
          if (error) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
          }
        } catch {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
        }
      }
    }

    clearPersistedAuthStorage()
    broadcastSignedOutAcrossTabs()
  },

  async logout(): Promise<void> {
    await this.signOut()
  },

  /**
   * Development-only helper when `env.useMockAdapter` is true, allowing local UI verification
   * of student, admin, and owner role isolation. Throws if invoked in live backend mode.
   */
  signInAsMockRole(role: 'student' | 'admin' | 'owner'): AuthSession {
    if (!env.useMockAdapter) {
      throw new Error('Preview role sign-in is disabled when connected to a live backend.')
    }
    const session: AuthSession = {
      user: MOCK_USERS[role],
      provider: 'mock',
    }
    mockStore.setSession(session)
    return session
  },

  subscribe(
    callback: (session: AuthSession | null) => void,
    options?: { onPasswordRecovery?: () => void },
  ): () => void {
    let requestSeq = 0
    let active = true
    let pendingTimer: ReturnType<typeof globalThis.setTimeout> | null = null

    const clearPending = () => {
      requestSeq += 1
      if (pendingTimer !== null) {
        globalThis.clearTimeout(pendingTimer)
        pendingTimer = null
      }
    }

    const handleExternalSignOut = () => {
      if (!active) return
      authEpoch += 1
      clearPending()
      mockStore.session = null
      clearPersistedAuthStorage()
      callback(null)
    }

    let channel: BroadcastChannel | null = null
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL)
        channel.onmessage = (event: MessageEvent) => {
          if (
            event.data &&
            typeof event.data === 'object' &&
            event.data.type === 'SIGNED_OUT' &&
            event.data.senderId !== TAB_INSTANCE_ID
          ) {
            handleExternalSignOut()
          }
        }
      } catch {
        channel = null
      }
    }

    const handleStorageEvent = (event: StorageEvent) => {
      if (!event.key) {
        // localStorage.clear() was called in another tab
        handleExternalSignOut()
        return
      }
      if (event.key === AUTH_SIGNOUT_STORAGE_KEY) {
        handleExternalSignOut()
        return
      }
      if (isAuthStorageKey(event.key) && event.newValue === null) {
        handleExternalSignOut()
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageEvent)
    }

    const cleanupCrossTab = () => {
      active = false
      clearPending()
      if (channel) {
        channel.close()
        channel = null
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageEvent)
      }
    }

    if (env.useMockAdapter) {
      const unsubMock = mockStore.subscribeAuth(callback)
      return () => {
        cleanupCrossTab()
        unsubMock()
      }
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      return cleanupCrossTab
    }

    const { data } = supabase.auth.onAuthStateChange((event, sbSession) => {
      const seq = ++requestSeq
      const epoch = authEpoch
      if (pendingTimer !== null) {
        globalThis.clearTimeout(pendingTimer)
        pendingTimer = null
      }

      if (event === 'PASSWORD_RECOVERY') {
        options?.onPasswordRecovery?.()
      }

      if (event === 'SIGNED_OUT' || !sbSession?.user) {
        clearPersistedAuthStorage()
        callback(null)
        return
      }

      // Defer PostgREST queries outside the GoTrue auth callback to avoid
      // deadlocking Supabase's internal session lock in @supabase/supabase-js v2.
      const sbUser = sbSession.user
      pendingTimer = globalThis.setTimeout(() => {
        pendingTimer = null
        void resolveSupabaseUserProfile(sbUser)
          .then((user) => {
            if (active && seq === requestSeq && epoch === authEpoch) {
              callback({ user, provider: 'supabase' })
            }
          })
          .catch(() => {
            // Preserve existing session state rather than silently downgrading role on transient error.
          })
      }, 0)
    })

    return () => {
      cleanupCrossTab()
      data.subscription.unsubscribe()
    }
  },
}
