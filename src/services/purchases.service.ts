import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { mockStore } from '@/mocks/store'
import type { PaymentStatus, PurchaseRecord } from '@/types'

/**
 * Schema-aligned `purchases` select joined with `packages` and `transactions`.
 * Intentionally selects only `voucher_id` (never selects voucher usernames or passwords).
 */
export const PURCHASE_SELECT =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity, price_kobo), transactions(id, status, amount_kobo, paid_at, provider_reference, created_at)'

/**
 * Inner-join variant used when filtering purchases by `transactions.provider_reference`.
 */
export const PURCHASE_SELECT_BY_TRANSACTION =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity, price_kobo), transactions!inner(id, status, amount_kobo, paid_at, provider_reference, created_at)'

/**
 * Fallback select for `transactions` when returning from checkout before the webhook
 * has created the `purchases` row. Never selects voucher credentials.
 */
export const TRANSACTION_SELECT =
  'id, user_id, package_id, amount_kobo, status, provider_reference, paid_at, created_at, packages(id, name, data_allowance, validity, price_kobo)'

const VALID_PAYMENT_STATUSES: ReadonlySet<PaymentStatus> = new Set([
  'pending',
  'processing',
  'paid',
  'failed',
  'expired',
  'fulfilment_exception',
  'refunded',
])

function normalizePaymentStatus(raw: unknown): PaymentStatus {
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase()
    if (VALID_PAYMENT_STATUSES.has(normalized as PaymentStatus)) {
      return normalized as PaymentStatus
    }
    if (normalized === 'success' || normalized === 'succeeded' || normalized === 'completed') {
      return 'paid'
    }
    if (normalized === 'abandoned' || normalized === 'cancelled' || normalized === 'canceled') {
      return 'expired'
    }
  }
  return 'pending'
}

function pickJoinedRecord(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    const first = value[0]
    return first && typeof first === 'object' ? (first as Record<string, unknown>) : null
  }
  if (value && typeof value === 'object') {
    return value as Record<string, unknown>
  }
  return null
}

export function mapPurchaseRow(row: Record<string, unknown>): PurchaseRecord {
  const pkg = pickJoinedRecord(row.packages)
  const tx = pickJoinedRecord(row.transactions)

  const createdAt = String(row.created_at ?? tx?.created_at ?? new Date().toISOString())
  const paidAt = tx?.paid_at ? String(tx.paid_at) : null
  const updatedAt = paidAt ?? (tx?.created_at ? String(tx.created_at) : createdAt)
  const rawAmount = tx?.amount_kobo ?? pkg?.price_kobo ?? 0
  const amountKobo = Number.isFinite(Number(rawAmount)) ? Number(rawAmount) : 0
  const voucherId = row.voucher_id ? String(row.voucher_id) : null
  const transactionId = row.transaction_id ? String(row.transaction_id) : null

  return {
    id: String(row.id),
    transactionId,
    reference: String(tx?.provider_reference ?? row.reference ?? transactionId ?? row.id),
    userId: String(row.user_id),
    packageId: String(row.package_id),
    voucherId,
    packageName: String(pkg?.name ?? 'Internet Voucher'),
    dataAllowanceLabel: String(pkg?.data_allowance || 'Straight Access'),
    validityLabel: String(pkg?.validity ?? ''),
    amountKobo,
    status: normalizePaymentStatus(tx?.status),
    voucherAssigned: Boolean(voucherId),
    createdAt,
    updatedAt,
    paidAt,
    failureReason: null,
  }
}

export function mapTransactionFallbackRow(row: Record<string, unknown>): PurchaseRecord {
  const pkg = pickJoinedRecord(row.packages)
  const createdAt = String(row.created_at ?? new Date().toISOString())
  const paidAt = row.paid_at ? String(row.paid_at) : null
  const updatedAt = paidAt ?? createdAt
  const rawAmount = row.amount_kobo ?? pkg?.price_kobo ?? 0
  const amountKobo = Number.isFinite(Number(rawAmount)) ? Number(rawAmount) : 0
  const transactionId = String(row.id)

  return {
    id: transactionId,
    transactionId,
    reference: String(row.provider_reference ?? transactionId),
    userId: String(row.user_id),
    packageId: String(row.package_id),
    voucherId: null,
    packageName: String(pkg?.name ?? 'Internet Voucher'),
    dataAllowanceLabel: String(pkg?.data_allowance || 'Straight Access'),
    validityLabel: String(pkg?.validity ?? ''),
    amountKobo,
    status: normalizePaymentStatus(row.status),
    voucherAssigned: false,
    createdAt,
    updatedAt,
    paidAt,
    failureReason: null,
  }
}

export const purchasesService = {
  /**
   * Lists the authenticated student's purchase records (without raw voucher codes).
   */
  async listMyPurchases(): Promise<PurchaseRecord[]> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Connect to the internet to load your purchase history.')
    }

    if (env.useMockAdapter) {
      const session = mockStore.session
      if (!session) {
        throw new Error('Unauthorized.')
      }
      return mockStore.purchases
        .filter((p) => p.userId === session.user.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((p) => ({ ...p }))
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Backend connection is not configured.')
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession()

    if (sessionError || !session?.user) {
      throw new Error('Unauthorized. Please sign in to view your purchase history.')
    }

    // Join only package/transaction details; voucher credentials remain exclusive to get-voucher.
    // Scoped to the current user in addition to RLS (`user_id = auth.uid()`).
    const { data, error } = await supabase
      .from('purchases')
      .select(PURCHASE_SELECT)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(error.message || 'Unable to load purchase history.')
    }

    return (data ?? []).map((row) => mapPurchaseRow(row as unknown as Record<string, unknown>))
  },

  async getMyPurchaseById(purchaseId: string): Promise<PurchaseRecord> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Connect to the internet to view purchase details.')
    }

    const cleanId = purchaseId.trim()
    if (!cleanId || /[,()\s]/.test(cleanId)) {
      throw new Error('Purchase record not found.')
    }

    if (env.useMockAdapter) {
      const session = mockStore.session
      if (!session) {
        throw new Error('Unauthorized.')
      }
      const record = mockStore.purchases.find(
        (p) => (p.id === cleanId || p.transactionId === cleanId) && p.userId === session.user.id,
      )
      if (!record) {
        throw new Error('Purchase record not found.')
      }
      return { ...record }
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Backend connection is not configured.')
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession()

    if (sessionError || !session?.user) {
      throw new Error('Unauthorized. Please sign in to view purchase details.')
    }

    // Support both `purchases.id` and `purchases.transaction_id` (used when returning from Novac checkout).
    const { data: purchaseRow, error: purchaseError } = await supabase
      .from('purchases')
      .select(PURCHASE_SELECT)
      .or(`id.eq.${cleanId},transaction_id.eq.${cleanId}`)
      .eq('user_id', session.user.id)
      .maybeSingle()

    if (purchaseError) {
      if (purchaseError.code === '22P02') {
        throw new Error('Purchase record not found.')
      }
      throw new Error(purchaseError.message || 'Unable to load purchase details.')
    }

    if (purchaseRow) {
      return mapPurchaseRow(purchaseRow as unknown as Record<string, unknown>)
    }

    // No `purchases` row exists yet (e.g., webhook still confirming payment, or transaction failed/expired).
    // Query `transactions` directly for the authoritative backend status — never trust URL query params.
    const { data: txRow, error: txError } = await supabase
      .from('transactions')
      .select(TRANSACTION_SELECT)
      .eq('id', cleanId)
      .eq('user_id', session.user.id)
      .maybeSingle()

    if (txError) {
      if (txError.code === '22P02') {
        throw new Error('Purchase record not found.')
      }
      throw new Error(txError.message || 'Unable to verify payment status.')
    }

    if (!txRow) {
      throw new Error('Purchase record not found.')
    }

    return mapTransactionFallbackRow(txRow as unknown as Record<string, unknown>)
  },
}
