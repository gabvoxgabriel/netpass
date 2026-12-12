import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { MOCK_OWNED_VOUCHERS } from '@/mocks/data'
import { mockStore } from '@/mocks/store'
import type { GetVoucherRequest, GetVoucherResponse, RetrievedVoucherCredential } from '@/types'

const DEFAULT_USAGE_STEPS = [
  'Connect your device to the OAU INTECU campus Wi-Fi network.',
  'Open a browser to trigger the INTECU captive login portal.',
  'Enter the voucher username and password exactly as displayed above.',
  'Click Connect. Your voucher remains saved in your NETPASS account.',
]

function normalizeVoucherItems(
  raw: Record<string, unknown>,
  fallbackPurchaseId: string,
): RetrievedVoucherCredential[] {
  const items: RetrievedVoucherCredential[] = []

  if (Array.isArray(raw.vouchers)) {
    for (const entry of raw.vouchers) {
      if (!entry || typeof entry !== 'object') continue
      const rec = entry as Record<string, unknown>
      const rawUser = rec.code ?? rec.username
      const rawPass = rec.password
      const username = typeof rawUser === 'string' ? rawUser.trim() : ''
      const password = typeof rawPass === 'string' ? rawPass.trim() : ''
      if (username && password) {
        items.push({
          purchaseId: String(rec.purchaseId ?? rec.purchase_id ?? fallbackPurchaseId),
          username,
          password,
        })
      }
    }
  }

  if (items.length === 0) {
    const rawUsername = raw.code ?? raw.username
    const rawPassword = raw.password
    const username = typeof rawUsername === 'string' ? rawUsername.trim() : ''
    const password = typeof rawPassword === 'string' ? rawPassword.trim() : ''
    if (username && password) {
      items.push({
        purchaseId: String(raw.purchaseId ?? raw.purchase_id ?? fallbackPurchaseId),
        username,
        password,
      })
    }
  }

  return items
}

function normalizeVoucherResponse(
  raw: Record<string, unknown>,
  fallbackPurchaseId: string,
): GetVoucherResponse {
  const vouchers = normalizeVoucherItems(raw, fallbackPurchaseId)

  if (vouchers.length === 0) {
    throw new Error('Voucher credentials are incomplete. Please contact campus support.')
  }

  const rawSteps = raw.usageSteps ?? raw.usage_steps
  const usageSteps =
    Array.isArray(rawSteps) && rawSteps.every((step) => typeof step === 'string')
      ? (rawSteps as string[])
      : DEFAULT_USAGE_STEPS

  const now = new Date().toISOString()
  const rawPurchasedAt =
    raw.purchasedAt ?? raw.purchased_at ?? raw.paidAt ?? raw.paid_at ?? raw.created_at
  if (typeof rawPurchasedAt !== 'string' || !rawPurchasedAt.trim()) {
    throw new Error('Voucher response is missing its purchase date. Please contact campus support.')
  }

  const primary = vouchers[0]
  const rawTxId = raw.transactionId ?? raw.transaction_id

  return {
    purchaseId: String(raw.purchaseId ?? raw.purchase_id ?? primary.purchaseId),
    transactionId: typeof rawTxId === 'string' && rawTxId.trim() ? rawTxId.trim() : null,
    reference: String(raw.reference ?? ''),
    packageName: String(raw.packageName ?? raw.package_name ?? 'INTECU Internet Pass'),
    dataAllowanceLabel: String(
      raw.dataAllowanceLabel ?? raw.data_allowance_label ?? raw.data_allowance ?? 'Straight Access',
    ),
    validityLabel: String(raw.validityLabel ?? raw.validity_label ?? raw.validity ?? ''),
    quantity: vouchers.length,
    username: primary.username,
    password: primary.password,
    vouchers,
    purchasedAt: rawPurchasedAt,
    retrievedAt: String(raw.retrievedAt ?? raw.retrieved_at ?? now),
    usageSteps,
  }
}

async function extractVoucherFunctionError(error: unknown): Promise<string> {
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
        // Fall back to HTTP status mapping below
      }

      if (context.status === 401) {
        return 'Unauthorized. Please sign in again to retrieve your voucher.'
      }
      if (context.status === 403) {
        return 'You do not have permission to access this voucher.'
      }
      if (context.status === 404) {
        return 'This purchase could not be found on your account.'
      }
      if (context.status === 409) {
        return 'A voucher is not available for this order yet. Payment must be confirmed first.'
      }
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim()
  }

  return 'Unable to retrieve your voucher credentials at this time.'
}

/**
 * Protected voucher retrieval service.
 * Security rules:
 * - Calls the ownership-checked `get-voucher` backend endpoint ONLY for paid orders.
 * - Never fetches unused stock to the client.
 * - Never writes retrieved voucher credentials (username or password) to localStorage,
 *   URLs, logs, analytics, or service worker caches.
 */
export const vouchersService = {
  async getOwnedVouchers(request: GetVoucherRequest): Promise<GetVoucherResponse> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Voucher retrieval requires an active internet connection. Reconnect to securely fetch your voucher.',
      )
    }

    const cleanPurchaseId = request.purchaseId?.trim() || ''
    const cleanTransactionId = request.transactionId?.trim() || ''
    const siblingPurchaseIds = (request.purchaseIds ?? []).map((id) => id.trim()).filter(Boolean)

    if (!cleanPurchaseId && !cleanTransactionId) {
      throw new Error('Missing purchase or transaction ID for voucher retrieval.')
    }

    if (env.useMockAdapter) {
      const session = mockStore.session
      if (!session) {
        throw new Error('Unauthorized. Sign in to retrieve your voucher.')
      }

      const purchase = mockStore.purchases.find(
        (p) =>
          (p.id === cleanPurchaseId ||
            (cleanTransactionId && p.transactionId === cleanTransactionId)) &&
          p.userId === session.user.id,
      )
      if (!purchase) {
        throw new Error('You do not have access to this purchase.')
      }

      if (purchase.status !== 'paid' || !purchase.voucherAssigned) {
        throw new Error(
          'A voucher is not available for this order yet. Payment must be confirmed and fulfilled by the backend first.',
        )
      }

      const fixture = MOCK_OWNED_VOUCHERS[purchase.id]
      if (!fixture) {
        throw new Error('Voucher record could not be retrieved from the backend.')
      }

      const vouchers = fixture.vouchers?.length
        ? fixture.vouchers
        : [
            {
              purchaseId: fixture.purchaseId,
              username: fixture.username,
              password: fixture.password,
            },
          ]

      return {
        ...fixture,
        quantity: vouchers.length,
        vouchers,
        retrievedAt: new Date().toISOString(),
      }
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Voucher retrieval service is not configured.')
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession()

    if (sessionError || !session?.access_token) {
      throw new Error('Unauthorized. Please sign in to retrieve your voucher.')
    }

    const invokeForIds = async (body: { purchaseId?: string; transactionId?: string }) => {
      const { data, error } = await supabase.functions.invoke<Record<string, unknown>>(
        'get-voucher',
        {
          body,
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        },
      )

      if (error || !data) {
        throw new Error(await extractVoucherFunctionError(error))
      }

      return normalizeVoucherResponse(data, body.purchaseId ?? cleanPurchaseId ?? cleanTransactionId)
    }

    // Invoke Supabase Edge Function `get-voucher` with ownership verification and Cache-Control: no-store.
    const primaryResponse = await invokeForIds({
      purchaseId: cleanPurchaseId || undefined,
      transactionId: cleanTransactionId || undefined,
    })

    // Backward-compatibility safeguard: if an older deployed `get-voucher` only returned 1 voucher
    // for a multi-voucher order, fetch any remaining sibling purchaseIds and merge cleanly.
    const returnedIds = new Set(primaryResponse.vouchers.map((v) => v.purchaseId))
    const missingSiblingIds = siblingPurchaseIds.filter((id) => !returnedIds.has(id))

    if (missingSiblingIds.length > 0) {
      const siblingResults = await Promise.all(
        missingSiblingIds.map((id) => invokeForIds({ purchaseId: id })),
      )
      const mergedVouchers = [...primaryResponse.vouchers]
      for (const res of siblingResults) {
        for (const item of res.vouchers) {
          if (!returnedIds.has(item.purchaseId)) {
            returnedIds.add(item.purchaseId)
            mergedVouchers.push(item)
          }
        }
      }

      return {
        ...primaryResponse,
        quantity: mergedVouchers.length,
        vouchers: mergedVouchers,
      }
    }

    return primaryResponse
  },

  async getOwnedVoucher(purchaseId: string): Promise<GetVoucherResponse> {
    return this.getOwnedVouchers({ purchaseId })
  },
}
