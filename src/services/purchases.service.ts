import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { mockStore } from '@/mocks/store'
import type { PaymentStatus, PurchaseRecord } from '@/types'

/**
 * Schema-aligned `purchases` select joined with `packages` and `transactions`.
 * Intentionally selects only `voucher_id` (never selects voucher usernames or passwords).
 */
export const PURCHASE_SELECT =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity, price_kobo), transactions(id, status, quantity, amount_kobo, paid_at, provider_reference, created_at)'

export const PURCHASE_SELECT_LEGACY =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity, price_kobo), transactions(id, status, amount_kobo, paid_at, provider_reference, created_at)'

/**
 * Inner-join variant used when filtering purchases by `transactions.provider_reference`.
 */
export const PURCHASE_SELECT_BY_TRANSACTION =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity, price_kobo), transactions!inner(id, status, quantity, amount_kobo, paid_at, provider_reference, created_at)'

export const PURCHASE_SELECT_BY_TRANSACTION_LEGACY =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity, price_kobo), transactions!inner(id, status, amount_kobo, paid_at, provider_reference, created_at)'

/**
 * Fallback select for `transactions` when returning from checkout before the webhook
 * has created the `purchases` row(s). Never selects voucher credentials.
 */
export const TRANSACTION_SELECT =
  'id, user_id, package_id, quantity, amount_kobo, status, provider_reference, paid_at, created_at, packages(id, name, data_allowance, validity, price_kobo)'

export const TRANSACTION_SELECT_LEGACY =
  'id, user_id, package_id, amount_kobo, status, provider_reference, paid_at, created_at, packages(id, name, data_allowance, validity, price_kobo)'

export function isMissingQuantityColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /quantity/i.test(error.message ?? '')
  )
}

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

function parsePositiveInt(value: unknown): number | null {
  const num = Number(value)
  if (Number.isInteger(num) && num > 0) return num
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
  const quantity = parsePositiveInt(tx?.quantity) ?? 1
  const rawUnitPrice = pkg?.price_kobo
  const unitPriceKobo =
    rawUnitPrice !== undefined && Number.isFinite(Number(rawUnitPrice)) && Number(rawUnitPrice) > 0
      ? Number(rawUnitPrice)
      : Math.round(amountKobo / quantity)
  const voucherId = row.voucher_id ? String(row.voucher_id) : null
  const transactionId = row.transaction_id ? String(row.transaction_id) : null
  const id = String(row.id)

  return {
    id,
    transactionId,
    purchaseIds: [id],
    quantity,
    unitPriceKobo,
    reference: String(tx?.provider_reference ?? row.reference ?? transactionId ?? id),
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

/**
 * Groups purchase rows that belong to the same multi-voucher `transaction_id`
 * into a single order-level `PurchaseRecord` while preserving all `purchaseIds`.
 */
export function aggregatePurchaseRows(rows: Array<Record<string, unknown>>): PurchaseRecord[] {
  const groupedOrder: string[] = []
  const buckets = new Map<string, Array<Record<string, unknown>>>()

  for (const row of rows) {
    const txId = row.transaction_id ? String(row.transaction_id) : null
    const groupKey = txId ? `tx:${txId}` : `pur:${String(row.id)}`
    const existing = buckets.get(groupKey)
    if (existing) {
      existing.push(row)
    } else {
      groupedOrder.push(groupKey)
      buckets.set(groupKey, [row])
    }
  }

  return groupedOrder.map((groupKey) => {
    const groupRows = buckets.get(groupKey)!
    const primary = mapPurchaseRow(groupRows[0])
    const purchaseIds = groupRows.map((r) => String(r.id))
    const assignedCount = groupRows.filter((r) => Boolean(r.voucher_id)).length
    const resolvedQuantity = Math.max(primary.quantity ?? 1, groupRows.length)
    const unitPriceKobo =
      primary.unitPriceKobo ?? Math.round(primary.amountKobo / Math.max(resolvedQuantity, 1))

    return {
      ...primary,
      purchaseIds,
      quantity: resolvedQuantity,
      unitPriceKobo,
      voucherAssigned: assignedCount > 0 && assignedCount >= resolvedQuantity,
    }
  })
}

export function mapTransactionFallbackRow(row: Record<string, unknown>): PurchaseRecord {
  const pkg = pickJoinedRecord(row.packages)
  const createdAt = String(row.created_at ?? new Date().toISOString())
  const paidAt = row.paid_at ? String(row.paid_at) : null
  const updatedAt = paidAt ?? createdAt
  const rawAmount = row.amount_kobo ?? pkg?.price_kobo ?? 0
  const amountKobo = Number.isFinite(Number(rawAmount)) ? Number(rawAmount) : 0
  const quantity = parsePositiveInt(row.quantity) ?? 1
  const rawUnitPrice = pkg?.price_kobo
  const unitPriceKobo =
    rawUnitPrice !== undefined && Number.isFinite(Number(rawUnitPrice)) && Number(rawUnitPrice) > 0
      ? Number(rawUnitPrice)
      : Math.round(amountKobo / quantity)
  const transactionId = String(row.id)

  return {
    id: transactionId,
    transactionId,
    purchaseIds: [],
    quantity,
    unitPriceKobo,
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
   * Lists the authenticated student's purchase orders (without raw voucher codes).
   * Multi-voucher transactions are grouped cleanly into one order with all `purchaseIds`.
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
        .map((p) => ({
          ...p,
          quantity: p.quantity ?? 1,
          purchaseIds: p.purchaseIds ?? [p.id],
        }))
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
    const primaryQuery = await supabase
      .from('purchases')
      .select(PURCHASE_SELECT)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })

    let rows: Array<Record<string, unknown>> = (primaryQuery.data ?? []) as unknown as Array<
      Record<string, unknown>
    >
    let queryError = primaryQuery.error

    if (queryError && isMissingQuantityColumnError(queryError)) {
      const legacyQuery = await supabase
        .from('purchases')
        .select(PURCHASE_SELECT_LEGACY)
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
      rows = (legacyQuery.data ?? []) as unknown as Array<Record<string, unknown>>
      queryError = legacyQuery.error
    }

    if (queryError) {
      throw new Error(queryError.message || 'Unable to load purchase history.')
    }

    return aggregatePurchaseRows(rows)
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
      return {
        ...record,
        quantity: record.quantity ?? 1,
        purchaseIds: record.purchaseIds ?? [record.id],
      }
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
    let useLegacySelect = false
    const primaryPurchaseQuery = await supabase
      .from('purchases')
      .select(PURCHASE_SELECT)
      .or(`id.eq.${cleanId},transaction_id.eq.${cleanId}`)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: true })

    let matchedRows: Array<Record<string, unknown>> = (primaryPurchaseQuery.data ??
      []) as unknown as Array<Record<string, unknown>>
    let purchaseError = primaryPurchaseQuery.error

    if (purchaseError && isMissingQuantityColumnError(purchaseError)) {
      useLegacySelect = true
      const legacyPurchaseQuery = await supabase
        .from('purchases')
        .select(PURCHASE_SELECT_LEGACY)
        .or(`id.eq.${cleanId},transaction_id.eq.${cleanId}`)
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true })
      matchedRows = (legacyPurchaseQuery.data ?? []) as unknown as Array<Record<string, unknown>>
      purchaseError = legacyPurchaseQuery.error
    }

    if (purchaseError) {
      if (purchaseError.code === '22P02') {
        throw new Error('Purchase record not found.')
      }
      throw new Error(purchaseError.message || 'Unable to load purchase details.')
    }

    // If matched via a single `purchases.id`, also load any sibling rows sharing the same `transaction_id`
    // so multi-voucher orders always display all delivered vouchers.
    if (matchedRows.length === 1 && matchedRows[0].transaction_id) {
      const txId = String(matchedRows[0].transaction_id)
      const siblingQuery = await supabase
        .from('purchases')
        .select(useLegacySelect ? PURCHASE_SELECT_LEGACY : PURCHASE_SELECT)
        .eq('transaction_id', txId)
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true })

      if (!siblingQuery.error && siblingQuery.data && siblingQuery.data.length > 0) {
        matchedRows = siblingQuery.data as unknown as Array<Record<string, unknown>>
      }
    }

    if (matchedRows.length > 0) {
      const aggregated = aggregatePurchaseRows(matchedRows)
      if (aggregated[0]) {
        return aggregated[0]
      }
    }

    // No `purchases` row exists yet (e.g., webhook still confirming payment, or transaction failed/expired).
    // Query `transactions` directly for the authoritative backend status — never trust URL query params.
    const primaryTxQuery = await supabase
      .from('transactions')
      .select(useLegacySelect ? TRANSACTION_SELECT_LEGACY : TRANSACTION_SELECT)
      .eq('id', cleanId)
      .eq('user_id', session.user.id)
      .maybeSingle()

    let txRow: Record<string, unknown> | null = primaryTxQuery.data
      ? (primaryTxQuery.data as unknown as Record<string, unknown>)
      : null
    let txError = primaryTxQuery.error

    if (txError && !useLegacySelect && isMissingQuantityColumnError(txError)) {
      const legacyTxQuery = await supabase
        .from('transactions')
        .select(TRANSACTION_SELECT_LEGACY)
        .eq('id', cleanId)
        .eq('user_id', session.user.id)
        .maybeSingle()
      txRow = legacyTxQuery.data ? (legacyTxQuery.data as unknown as Record<string, unknown>) : null
      txError = legacyTxQuery.error
    }

    if (txError) {
      if (txError.code === '22P02') {
        throw new Error('Purchase record not found.')
      }
      throw new Error(txError.message || 'Unable to verify payment status.')
    }

    if (!txRow) {
      throw new Error('Purchase record not found.')
    }

    return mapTransactionFallbackRow(txRow)
  },
}
