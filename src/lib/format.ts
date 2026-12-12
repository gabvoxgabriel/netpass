const ngnWholeFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const ngnExactFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Formats an authoritative integer kobo amount for display in Nigerian Naira.
 * Example: 50000 -> "₦500", 125050 -> "₦1,250.50"
 */
export function formatNaira(amountKobo: number): string {
  if (!Number.isFinite(amountKobo)) {
    return '₦0'
  }
  const integerKobo = Math.round(amountKobo)
  const naira = integerKobo / 100
  return integerKobo % 100 === 0 ? ngnWholeFormatter.format(naira) : ngnExactFormatter.format(naira)
}

/**
 * Converts a user-entered Naira string in an admin form into integer kobo.
 * Returns null if the input is not a positive valid monetary value.
 */
export function parseNairaToKobo(nairaValue: string | number): number | null {
  const normalized =
    typeof nairaValue === 'number'
      ? nairaValue
      : Number(String(nairaValue).trim().replace(/,/g, ''))
  if (!Number.isFinite(normalized) || normalized <= 0) {
    return null
  }
  const kobo = Math.round(normalized * 100)
  return kobo > 0 ? kobo : null
}

export function koboToNairaInput(amountKobo: number): string {
  if (!Number.isFinite(amountKobo)) return ''
  return amountKobo % 100 === 0 ? String(amountKobo / 100) : (amountKobo / 100).toFixed(2)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-NG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-NG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function maskVoucherCode(code: string): string {
  const clean = code.trim()
  if (clean.length <= 4) return '••••'
  const visibleTail = clean.slice(-4)
  return `${'•'.repeat(Math.min(8, clean.length - 4))}-${visibleTail}`
}
