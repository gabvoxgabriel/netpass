import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { cn } from '@/lib/utils'

export const AUTH_CARD_SURFACE_CLASS =
  'relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-white/80'

export const AUTH_INPUT_CLASS =
  'h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-10 text-base text-[#0f172a] placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus-visible:border-blue-600 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-blue-600/10 focus-visible:ring-offset-0 sm:text-sm'

export const AUTH_PRIMARY_BUTTON_CLASS =
  'h-11 w-full rounded-xl bg-[#2563eb] font-semibold text-white shadow-[0_1px_2px_rgba(15,23,42,0.08),0_8px_18px_-6px_rgba(37,99,235,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1d4ed8] hover:shadow-[0_4px_12px_rgba(15,23,42,0.10),0_12px_22px_-8px_rgba(37,99,235,0.5)] active:translate-y-0 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60'

export function AuthAmbientBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className="absolute left-1/2 top-1/2 h-[560px] w-[560px] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(37, 99, 235, 0.085) 0%, rgba(15, 23, 42, 0.035) 44%, rgba(248, 250, 252, 0) 74%)',
        }}
      />
    </div>
  )
}

export function AuthCardAccentBar() {
  return (
    <div
      aria-hidden="true"
      className="h-[3px] w-full bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-blue-500"
    />
  )
}

interface AuthBrandHeaderProps {
  title: string
  subtitle: string
}

export function AuthBrandHeader({ title, subtitle }: AuthBrandHeaderProps) {
  return (
    <div className="flex flex-col items-center text-center">
      <Link
        to="/"
        className="group inline-flex items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] ring-1 ring-inset ring-white transition-transform duration-200 group-hover:-translate-y-0.5">
          <img
            src="/brand/netpass-n.png"
            alt="NETPASS"
            className="h-7 w-7 object-contain"
          />
        </span>
        <span className="flex flex-col text-left leading-none">
          <span className="text-[17px] font-bold tracking-tight text-[#0f172a]">NETPASS</span>
          <span className="mt-1 text-[11px] font-medium text-slate-500">
            OAU INTECU Voucher Portal
          </span>
        </span>
      </Link>

      <h1 className="mt-5 text-[22px] font-bold tracking-tight text-[#0f172a] sm:text-2xl">
        {title}
      </h1>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{subtitle}</p>
    </div>
  )
}

export function AuthTrustFooter() {
  return (
    <p className="flex items-center justify-center gap-1.5 px-2 text-center text-xs font-medium text-slate-500">
      <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span>Secured by Supabase Auth &bull; Instant voucher vault</span>
    </p>
  )
}

interface PasswordStrengthResult {
  level: 0 | 1 | 2 | 3 | 4
  label: '' | 'Weak' | 'Fair' | 'Good' | 'Strong'
  barColor: string
  textColor: string
}

function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      level: 0,
      label: '',
      barColor: 'bg-slate-200',
      textColor: 'text-slate-400',
    }
  }

  const hasMinLen = password.length >= 8
  const hasLongLen = password.length >= 12
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /\d/.test(password)
  const hasSymbol = /[^A-Za-z0-9]/.test(password)

  let score = 0
  if (hasMinLen) score += 1
  if (hasLower && hasUpper) score += 1
  if (hasDigit) score += 1
  if (hasSymbol || hasLongLen) score += 1

  // Any password shorter than 8 characters stays Weak
  const level = (hasMinLen ? Math.max(1, Math.min(4, score)) : 1) as 1 | 2 | 3 | 4

  switch (level) {
    case 1:
      return {
        level: 1,
        label: 'Weak',
        barColor: 'bg-rose-500',
        textColor: 'text-rose-600',
      }
    case 2:
      return {
        level: 2,
        label: 'Fair',
        barColor: 'bg-amber-500',
        textColor: 'text-amber-600',
      }
    case 3:
      return {
        level: 3,
        label: 'Good',
        barColor: 'bg-[#2563eb]',
        textColor: 'text-[#2563eb]',
      }
    case 4:
      return {
        level: 4,
        label: 'Strong',
        barColor: 'bg-emerald-500',
        textColor: 'text-emerald-600',
      }
  }
}

export function PasswordStrengthIndicator({ password }: { password: string }) {
  const { level, label, barColor, textColor } = evaluatePasswordStrength(password)

  return (
    <div className="pt-1" aria-live="polite">
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors duration-300',
              segment <= level ? barColor : 'bg-slate-200/90',
            )}
          />
        ))}
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-500">
          {level === 0
            ? 'At least 8 characters'
            : level < 3
              ? 'Add uppercase, numbers, or symbols'
              : 'Great password strength'}
        </span>
        {label && <span className={cn('font-semibold', textColor)}>{label}</span>}
      </div>
    </div>
  )
}
