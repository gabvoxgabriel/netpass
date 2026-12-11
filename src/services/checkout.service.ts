import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { mockStore } from '@/mocks/store'
import type { CreateCheckoutRequest, CreateCheckoutResponse, PurchaseRecord } from '@/types'
import {
  mapPurchaseRow,
  mapTransactionFallbackRow,
  PURCHASE_SELECT_BY_TRANSACTION,
  purchasesService,
  TRANSACTION_SELECT,
} from './purchases.service'

function assertOnlineForPayment(): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error(
      'Purchasing and payment verification require an active internet connection. Please reconnect and try again.',
    )
  }
}

async function extractCheckoutFunctionError(error: unknown): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: unknown }).context
    if (context instanceof Response) {
      try {
        const payload = (await context.clone().json()) as {
          error?: unknown
          message?: unknown
        }
        if (typeof payload?.error === 'string' && payload.error.trim()) {
          return payload.error.trim()
        }
        if (typeof payload?.message === 'string' && payload.message.trim()) {
          return payload.message.trim()
        }
      } catch {
        try {
          const text = (await context.clone().text()).trim()
          if (text && text.length <= 240 && !/^</.test(text)) {
            return text
          }
        } catch {
          // Fall through to status-based fallback messages below
        }
      }

      if (context.status === 401) {
        return 'Your session has expired. Please sign in again to start checkout.'
      }
      if (context.status === 404) {
        return 'This voucher package is unavailable or no longer active.'
      }
      if (context.status === 409) {
        return 'No vouchers currently in stock for this package.'
      }
      if (context.status === 502) {
        return 'Unable to initialize payment with the payment gateway right now. Please try again shortly.'
      }
    }
  }

  if (error instanceof Error && error.message.trim()) {
    if (/failed to send a request to the edge function|functionsfetcherror/i.test(error.message)) {
      return 'Unable to reach the checkout service. Please check your internet connection and try again.'
    }
    return error.message.trim()
  }

  return 'Unable to start checkout. Please try again.'
}

export const checkoutService = {
  /**
   * Initiates a backend-authoritative checkout session via the `create-checkout` Edge Function.
   * - Never sends a client-calculated price.
   * - Never fabricates a "paid" or "voucher delivered" state.
   */
  async createCheckout(request: CreateCheckoutRequest): Promise<CreateCheckoutResponse> {
    assertOnlineForPayment()

    if (env.useMockAdapter) {
      const session = mockStore.session
      if (!session) {
        throw new Error('You must sign in before starting checkout.')
      }

      const pkg = mockStore.packages.find((p) => p.id === request.packageId && p.isActive)
      if (!pkg) {
        throw new Error('The selected package is no longer available.')
      }

      const now = new Date()
      const expiresAt = new Date(now.getTime() + 15 * 60_000).toISOString()
      const suffix = Math.floor(1000 + Math.random() * 9000)
      const purchaseId = `pur_${Date.now()}`
      const reference = `NP-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${suffix}`

      // Strictly create a `pending` order. NEVER fake `paid` or assign a voucher client-side.
      const pendingPurchase: PurchaseRecord = {
        id: purchaseId,
        reference,
        userId: session.user.id,
        packageId: pkg.id,
        packageName: pkg.name,
        dataAllowanceLabel: pkg.dataAllowanceLabel,
        validityLabel: pkg.validityLabel,
        amountKobo: pkg.priceKobo,
        status: 'pending',
        voucherAssigned: false,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        paidAt: null,
        failureReason: null,
      }

      mockStore.purchases.unshift(pendingPurchase)
      mockStore.adminTransactions.unshift({
        id: purchaseId,
        reference,
        studentId: session.user.id,
        studentName: session.user.fullName,
        studentEmail: session.user.email,
        packageId: pkg.id,
        packageName: pkg.name,
        amountKobo: pkg.priceKobo,
        status: 'pending',
        voucherAssigned: false,
        gatewayProvider: 'Awaiting live gateway connection',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      })

      return {
        purchaseId,
        reference,
        status: 'pending',
        authoritativeAmountKobo: pkg.priceKobo,
        packageId: pkg.id,
        packageName: pkg.name,
        authorizationUrl: null,
        expiresAt,
        message:
          'Checkout order created in pending state. Redirect to the live payment gateway will activate once the Supabase `create-checkout` Edge Function and gateway webhooks are connected.',
      }
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Payment service backend is not configured.')
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession()

    if (sessionError || !session?.access_token) {
      throw new Error('You must sign in before starting checkout.')
    }

    // Invoke Supabase Edge Function `create-checkout`.
    // Server responsibilities:
    // 1. Authenticate user from JWT.
    // 2. Look up authoritative active `package.price_kobo` on the server.
    // 3. Enforce idempotency using `request.idempotencyKey`.
    // 4. Reserve voucher atomically and initialize Novac checkout session (`checkoutUrl`).
    const { data, error } = await supabase.functions.invoke<Record<string, unknown>>(
      'create-checkout',
      {
        body: {
          packageId: request.packageId,
          idempotencyKey: request.idempotencyKey,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      },
    )

    if (error || !data) {
      throw new Error(await extractCheckoutFunctionError(error))
    }

    if (typeof data.error === 'string' && data.error.trim()) {
      throw new Error(data.error.trim())
    }

    const transactionId = String(data.transactionId ?? data.purchaseId ?? '')
    const checkoutUrl =
      typeof data.checkoutUrl === 'string'
        ? data.checkoutUrl
        : typeof data.authorizationUrl === 'string'
          ? data.authorizationUrl
          : null

    return {
      purchaseId: String(data.purchaseId ?? transactionId),
      transactionId,
      reference: String(data.reference ?? ''),
      status: (typeof data.status === 'string' ? data.status : 'pending') as CreateCheckoutResponse['status'],
      authoritativeAmountKobo: Number(data.authoritativeAmountKobo ?? 0),
      packageId: String(data.packageId ?? request.packageId),
      packageName: String(data.packageName ?? ''),
      authorizationUrl: checkoutUrl,
      checkoutUrl,
      expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : null,
      message: typeof data.message === 'string' ? data.message : undefined,
    }
  },

  /**
   * Queries authoritative purchase/payment status by purchase ID or transaction ID.
   * Always relies on backend state rather than URL query params.
   */
  async getPaymentStatus(purchaseId: string): Promise<PurchaseRecord> {
    assertOnlineForPayment()
    return purchasesService.getMyPurchaseById(purchaseId)
  },

  /**
   * Safely resolves a payment gateway redirect callback using the payment reference.
   * Explicitly ignores any client-side `?status=success` query parameters and checks
   * the authoritative backend record instead.
   */
  async verifyByReference(reference: string): Promise<PurchaseRecord> {
    assertOnlineForPayment()

    const cleanRef = reference.trim()
    if (!cleanRef) {
      throw new Error('Missing payment reference.')
    }

    if (env.useMockAdapter) {
      const session = mockStore.session
      if (!session) {
        throw new Error('Unauthorized. Please sign in to verify this payment.')
      }
      const found = mockStore.purchases.find(
        (p) =>
          p.reference.toLowerCase() === cleanRef.toLowerCase() && p.userId === session.user.id,
      )
      if (!found) {
        throw new Error(
          `No payment record matching reference "${cleanRef}" was found on your account.`,
        )
      }
      return { ...found }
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
      throw new Error('Unauthorized. Please sign in to verify this payment.')
    }

    // Query authoritative payment status by `transactions.provider_reference` joined with `packages`.
    // NEVER trust URL query parameters as proof of payment.
    const { data, error } = await supabase
      .from('purchases')
      .select(PURCHASE_SELECT_BY_TRANSACTION)
      .eq('transactions.provider_reference', cleanRef)
      .eq('user_id', session.user.id)
      .maybeSingle()

    if (error) {
      throw new Error('Could not verify this payment reference with the server.')
    }

    if (data) {
      return mapPurchaseRow(data as unknown as Record<string, unknown>)
    }

    const { data: txRow, error: txError } = await supabase
      .from('transactions')
      .select(TRANSACTION_SELECT)
      .eq('provider_reference', cleanRef)
      .eq('user_id', session.user.id)
      .maybeSingle()

    if (txError || !txRow) {
      throw new Error('Could not verify this payment reference with the server.')
    }

    return mapTransactionFallbackRow(txRow as unknown as Record<string, unknown>)
  },
}
