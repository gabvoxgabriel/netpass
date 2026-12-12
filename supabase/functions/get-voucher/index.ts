import { createClient } from 'npm:@supabase/supabase-js@2'

const BASE_RESPONSE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
}

interface GetVoucherBody {
  purchaseId?: unknown
  purchase_id?: unknown
  transactionId?: unknown
  transaction_id?: unknown
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...BASE_RESPONSE_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('Authorization') ?? req.headers.get('authorization')
  if (!authHeader) return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  const token = match?.[1]?.trim()
  return token && token.length > 0 ? token : null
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

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

async function extractLookupIds(req: Request): Promise<{
  purchaseId: string | null
  transactionId: string | null
  invalidJson: boolean
}> {
  const url = new URL(req.url)
  const queryPurchaseId =
    nonEmptyString(url.searchParams.get('purchaseId')) ??
    nonEmptyString(url.searchParams.get('purchase_id'))
  const queryTransactionId =
    nonEmptyString(url.searchParams.get('transactionId')) ??
    nonEmptyString(url.searchParams.get('transaction_id'))

  if (req.method === 'GET') {
    return {
      purchaseId: queryPurchaseId,
      transactionId: queryTransactionId,
      invalidJson: false,
    }
  }

  let rawText = ''
  try {
    rawText = await req.text()
  } catch {
    return {
      purchaseId: queryPurchaseId,
      transactionId: queryTransactionId,
      invalidJson: !queryPurchaseId && !queryTransactionId,
    }
  }

  if (!rawText.trim()) {
    return {
      purchaseId: queryPurchaseId,
      transactionId: queryTransactionId,
      invalidJson: false,
    }
  }

  let body: GetVoucherBody
  try {
    body = JSON.parse(rawText) as GetVoucherBody
  } catch {
    return {
      purchaseId: queryPurchaseId,
      transactionId: queryTransactionId,
      invalidJson: !queryPurchaseId && !queryTransactionId,
    }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      purchaseId: queryPurchaseId,
      transactionId: queryTransactionId,
      invalidJson: !queryPurchaseId && !queryTransactionId,
    }
  }

  const bodyPurchaseId = nonEmptyString(body.purchaseId) ?? nonEmptyString(body.purchase_id)
  const bodyTransactionId =
    nonEmptyString(body.transactionId) ?? nonEmptyString(body.transaction_id)

  return {
    purchaseId: bodyPurchaseId ?? queryPurchaseId,
    transactionId: bodyTransactionId ?? queryTransactionId,
    invalidJson: false,
  }
}

const PURCHASE_LOOKUP_SELECT =
  'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name, data_allowance, validity), transactions(id, user_id, status, provider_reference, paid_at, created_at)'

Deno.serve(async (req: Request) => {
  // 1. Handle CORS preflight with explicit Cache-Control: no-store
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: BASE_RESPONSE_HEADERS,
    })
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use GET or POST.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Supabase backend environment is not configured.' }, 500)
  }

  // 2. Verify caller JWT via Supabase Auth
  const accessToken = extractBearerToken(req)
  if (!accessToken) {
    return jsonResponse({ error: 'Unauthorized: missing or invalid Authorization header.' }, 401)
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(accessToken)

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized: invalid or expired session token.' }, 401)
  }

  // 3. Read purchaseId and/or transactionId from request body or query string
  const { purchaseId, transactionId, invalidJson } = await extractLookupIds(req)
  if (invalidJson) {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
  }

  if (
    (!purchaseId && !transactionId) ||
    (purchaseId && purchaseId.length > 128) ||
    (transactionId && transactionId.length > 128)
  ) {
    return jsonResponse({ error: 'Missing or invalid purchaseId or transactionId.' }, 400)
  }

  // 4. Load target purchase row(s) using service-role client (without user_id filter to distinguish 404 vs 403)
  let purchaseRecords: Array<Record<string, unknown>> = []

  if (transactionId) {
    const { data, error } = await supabaseAdmin
      .from('purchases')
      .select(PURCHASE_LOOKUP_SELECT)
      .eq('transaction_id', transactionId)
      .order('created_at', { ascending: true })

    if (error) {
      if (error.code === '22P02') {
        return jsonResponse({ error: 'Purchase not found.' }, 404)
      }
      return jsonResponse({ error: 'Unable to verify purchase record right now.' }, 500)
    }

    purchaseRecords = (data ?? []) as unknown as Array<Record<string, unknown>>
  } else if (purchaseId) {
    const { data: byIdRow, error: byIdError } = await supabaseAdmin
      .from('purchases')
      .select(PURCHASE_LOOKUP_SELECT)
      .eq('id', purchaseId)
      .maybeSingle()

    if (byIdError) {
      if (byIdError.code === '22P02') {
        return jsonResponse({ error: 'Purchase not found.' }, 404)
      }
      return jsonResponse({ error: 'Unable to verify purchase record right now.' }, 500)
    }

    if (byIdRow) {
      const firstRecord = byIdRow as unknown as Record<string, unknown>
      const ownerId = nonEmptyString(firstRecord.user_id)
      if (!ownerId || ownerId !== user.id) {
        return jsonResponse({ error: 'Forbidden: you do not have access to this purchase.' }, 403)
      }

      const resolvedTxId = nonEmptyString(firstRecord.transaction_id)
      if (resolvedTxId) {
        const { data: siblingRows, error: siblingError } = await supabaseAdmin
          .from('purchases')
          .select(PURCHASE_LOOKUP_SELECT)
          .eq('transaction_id', resolvedTxId)
          .eq('user_id', user.id)
          .order('created_at', { ascending: true })

        if (!siblingError && siblingRows && siblingRows.length > 0) {
          purchaseRecords = siblingRows as unknown as Array<Record<string, unknown>>
        } else {
          purchaseRecords = [firstRecord]
        }
      } else {
        purchaseRecords = [firstRecord]
      }
    } else {
      // Allow looking up by transaction_id passed in purchaseId parameter (Novac redirect path)
      const { data: byTxRows, error: byTxError } = await supabaseAdmin
        .from('purchases')
        .select(PURCHASE_LOOKUP_SELECT)
        .eq('transaction_id', purchaseId)
        .order('created_at', { ascending: true })

      if (byTxError) {
        if (byTxError.code === '22P02') {
          return jsonResponse({ error: 'Purchase not found.' }, 404)
        }
        return jsonResponse({ error: 'Unable to verify purchase record right now.' }, 500)
      }

      purchaseRecords = (byTxRows ?? []) as unknown as Array<Record<string, unknown>>
    }
  }

  if (purchaseRecords.length === 0) {
    return jsonResponse({ error: 'Purchase not found.' }, 404)
  }

  // 5. Verify strict ownership for every purchase row
  for (const row of purchaseRecords) {
    const ownerId = nonEmptyString(row.user_id)
    if (!ownerId || ownerId !== user.id) {
      return jsonResponse({ error: 'Forbidden: you do not have access to this purchase.' }, 403)
    }
  }

  const primaryPurchase = purchaseRecords[0]
  const resolvedTransactionId = nonEmptyString(primaryPurchase.transaction_id)

  // 6. Verify the underlying transaction is paid and belongs to the same student
  let transaction = pickJoinedRecord(primaryPurchase.transactions)

  if (!transaction && resolvedTransactionId) {
    const { data: txRow, error: txError } = await supabaseAdmin
      .from('transactions')
      .select('id, user_id, status, provider_reference, paid_at, created_at')
      .eq('id', resolvedTransactionId)
      .maybeSingle()

    if (txError) {
      return jsonResponse({ error: 'Unable to verify payment status for this purchase.' }, 500)
    }
    transaction = txRow ? (txRow as unknown as Record<string, unknown>) : null
  }

  if (!transaction) {
    return jsonResponse(
      { error: 'Voucher is unavailable until payment confirmation is recorded.' },
      409,
    )
  }

  const txOwnerId = nonEmptyString(transaction.user_id)
  if (txOwnerId && txOwnerId !== user.id) {
    return jsonResponse({ error: 'Forbidden: you do not have access to this purchase.' }, 403)
  }

  const txStatus = nonEmptyString(transaction.status)?.toLowerCase() ?? ''
  if (txStatus !== 'paid') {
    return jsonResponse(
      { error: 'A voucher is not available for this order yet. Payment must be confirmed first.' },
      409,
    )
  }

  // 7. Fetch ONLY the assigned sold vouchers linked to these purchase rows
  const voucherIds: string[] = []
  for (const row of purchaseRecords) {
    const vId = nonEmptyString(row.voucher_id)
    if (!vId) {
      return jsonResponse(
        { error: 'A voucher has not been assigned to this purchase yet.' },
        409,
      )
    }
    voucherIds.push(vId)
  }

  const { data: voucherRows, error: voucherError } = await supabaseAdmin
    .from('vouchers')
    .select('id, package_id, code, password, status')
    .in('id', voucherIds)

  if (voucherError) {
    return jsonResponse({ error: 'Unable to retrieve assigned voucher credentials.' }, 500)
  }

  const voucherById = new Map<string, Record<string, unknown>>()
  for (const row of voucherRows ?? []) {
    const rec = row as unknown as Record<string, unknown>
    const id = nonEmptyString(rec.id)
    if (id) voucherById.set(id, rec)
  }

  const resolvedVouchers: Array<{
    purchaseId: string
    code: string
    username: string
    password: string
  }> = []

  for (const row of purchaseRecords) {
    const pId = String(row.id)
    const vId = nonEmptyString(row.voucher_id)
    const voucherRecord = vId ? voucherById.get(vId) : null

    if (!voucherRecord) {
      return jsonResponse({ error: 'Assigned voucher record not found.' }, 404)
    }

    const voucherStatus = nonEmptyString(voucherRecord.status)?.toLowerCase() ?? ''

    // Strictly refuse to expose unused (`available`), `reserved`, or `disabled` voucher stock.
    if (voucherStatus !== 'sold') {
      const message =
        voucherStatus === 'disabled'
          ? 'This voucher has been disabled. Please contact campus support.'
          : 'Assigned voucher is not ready for delivery. Please contact campus support.'
      return jsonResponse({ error: message }, 409)
    }

    const purchasePackageId = nonEmptyString(row.package_id)
    const voucherPackageId = nonEmptyString(voucherRecord.package_id)
    if (purchasePackageId && voucherPackageId && purchasePackageId !== voucherPackageId) {
      return jsonResponse(
        { error: 'Voucher assignment mismatch detected. Please contact campus support.' },
        409,
      )
    }

    const code = nonEmptyString(voucherRecord.code)
    const password = nonEmptyString(voucherRecord.password)
    if (!code || !password) {
      return jsonResponse(
        { error: 'Voucher credentials are incomplete. Please contact campus support.' },
        500,
      )
    }

    resolvedVouchers.push({
      purchaseId: pId,
      code,
      username: code,
      password,
    })
  }

  // 8. Resolve package metadata and purchase timestamp
  let pkg = pickJoinedRecord(primaryPurchase.packages)
  const primaryPackageId = nonEmptyString(primaryPurchase.package_id)
  if (!pkg && primaryPackageId) {
    const { data: pkgRow } = await supabaseAdmin
      .from('packages')
      .select('id, name, data_allowance, validity')
      .eq('id', primaryPackageId)
      .maybeSingle()
    pkg = pkgRow ? (pkgRow as unknown as Record<string, unknown>) : null
  }

  const packageName = nonEmptyString(pkg?.name) ?? 'INTECU Internet Pass'
  const dataAllowanceLabel = nonEmptyString(pkg?.data_allowance) ?? 'Straight Access'
  const validityLabel = nonEmptyString(pkg?.validity) ?? ''
  const reference =
    nonEmptyString(transaction.provider_reference) ?? resolvedTransactionId ?? String(primaryPurchase.id)
  const purchasedAt =
    nonEmptyString(transaction.paid_at) ??
    nonEmptyString(primaryPurchase.created_at) ??
    nonEmptyString(transaction.created_at) ??
    new Date().toISOString()

  const firstVoucher = resolvedVouchers[0]

  // 9. Return assigned voucher credential(s) and safe purchase metadata (Cache-Control: no-store)
  return jsonResponse({
    purchaseId: firstVoucher.purchaseId,
    transactionId: resolvedTransactionId,
    reference,
    code: firstVoucher.code,
    username: firstVoucher.username,
    password: firstVoucher.password,
    packageName,
    dataAllowanceLabel,
    validityLabel,
    quantity: resolvedVouchers.length,
    purchasedAt,
    vouchers: resolvedVouchers,
  })
})
