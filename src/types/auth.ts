export type UserRole = 'student' | 'admin' | 'owner'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  matricNumber?: string | null
  role: UserRole
  createdAt: string
}

export interface AuthSession {
  user: AuthUser
  provider: 'supabase' | 'mock'
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterCredentials {
  fullName: string
  matricNumber?: string
  email: string
  password: string
}

export interface ForgotPasswordPayload {
  email: string
}

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === 'admin' || role === 'owner'
}
