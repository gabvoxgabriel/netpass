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

async function extractPurchaseId(
  req: Request,
): Promise<{ purchaseId: string | null; invalidJson: boolean }> {
  const url = new URL(req.url)
  const fromQuery =
    nonEmptyString(url.searchParams.get('purchaseId')) ??
    nonEmptyString(url.searchParams.get('purchase_id'))

  if (req.method === 'GET') {
    return { purchaseId: fromQuery, invalidJson: false }
  }

  let rawText = ''
  try {
    rawText = await req.text()
  } catch {
    return { purchaseId: fromQuery, invalidJson: !fromQuery }
  }

  if (!rawText.trim()) {
    return { purchaseId: fromQuery, invalidJson: false }
  }

  let body: GetVoucherBody
  try {
    body = JSON.parse(rawText) as GetVoucherBody
  } catch {
    return { purchaseId: fromQuery, invalidJson: !fromQuery }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { purchaseId: fromQuery, invalidJson: !fromQuery }
  }

  const fromBody = nonEmptyString(body.purchaseId) ?? nonEmptyString(body.purchase_id)
  return { purchaseId: fromBody ?? fromQuery, invalidJson: false }
}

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

  // 3. Read purchaseId from request body or query string
  const { purchaseId, invalidJson } = await extractPurchaseId(req)
  if (invalidJson) {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
  }

  if (!purchaseId || purchaseId.length > 128) {
    return jsonResponse({ error: 'Missing or invalid purchaseId.' }, 400)
  }

  // 4. Query public.purchases using the service-role client (without user_id filter so we can distinguish 404 vs 403)
  const { data: purchaseRow, error: purchaseError } = await supabaseAdmin
    .from('purchases')
    .select(
      'id, transaction_id, user_id, package_id, voucher_id, created_at, packages(id, name), transactions(id, user_id, status, paid_at, created_at)',
    )
    .eq('id', purchaseId)
    .maybeSingle()

  if (purchaseError) {
    if (purchaseError.code === '22P02') {
      return jsonResponse({ error: 'Purchase not found.' }, 404)
    }
    return jsonResponse({ error: 'Unable to verify purchase record right now.' }, 500)
  }

  if (!purchaseRow) {
    return jsonResponse({ error: 'Purchase not found.' }, 404)
  }

  const purchaseRecord = purchaseRow as unknown as Record<string, unknown>

  // 5. Verify ownership: purchase.user_id === user.id
  const purchaseOwnerId = nonEmptyString(purchaseRecord.user_id)
  if (!purchaseOwnerId || purchaseOwnerId !== user.id) {
    return jsonResponse({ error: 'Forbidden: you do not have access to this purchase.' }, 403)
  }

  // 6. Verify the underlying transaction is paid and belongs to the same student
  let transaction = pickJoinedRecord(purchaseRecord.transactions)
  const transactionId = nonEmptyString(purchaseRecord.transaction_id)

  if (!transaction && transactionId) {
    const { data: txRow, error: txError } = await supabaseAdmin
      .from('transactions')
      .select('id, user_id, status, paid_at, created_at')
      .eq('id', transactionId)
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

  // 7. Verify an assigned voucher exists and fetch ONLY that single assigned sold voucher
  const voucherId = nonEmptyString(purchaseRecord.voucher_id)
  if (!voucherId) {
    return jsonResponse(
      { error: 'A voucher has not been assigned to this purchase yet.' },
      409,
    )
  }

  const { data: voucherRow, error: voucherError } = await supabaseAdmin
    .from('vouchers')
    .select('id, package_id, code, password, status')
    .eq('id', voucherId)
    .maybeSingle()

  if (voucherError) {
    return jsonResponse({ error: 'Unable to retrieve assigned voucher credentials.' }, 500)
  }

  if (!voucherRow) {
    return jsonResponse({ error: 'Assigned voucher record not found.' }, 404)
  }

  const voucherRecord = voucherRow as unknown as Record<string, unknown>
  const voucherStatus = nonEmptyString(voucherRecord.status)?.toLowerCase() ?? ''

  // Strictly refuse to expose unused (`available`), `reserved`, or `disabled` voucher stock.
  if (voucherStatus !== 'sold') {
    const message =
      voucherStatus === 'disabled'
        ? 'This voucher has been disabled. Please contact campus support.'
        : 'Assigned voucher is not ready for delivery. Please contact campus support.'
    return jsonResponse({ error: message }, 409)
  }

  const purchasePackageId = nonEmptyString(purchaseRecord.package_id)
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

  // 8. Resolve package name and purchase timestamp
  let pkg = pickJoinedRecord(purchaseRecord.packages)
  if (!pkg && purchasePackageId) {
    const { data: pkgRow } = await supabaseAdmin
      .from('packages')
      .select('id, name')
      .eq('id', purchasePackageId)
      .maybeSingle()
    pkg = pkgRow ? (pkgRow as unknown as Record<string, unknown>) : null
  }

  const packageName = nonEmptyString(pkg?.name) ?? 'INTECU Internet Pass'
  const purchasedAt =
    nonEmptyString(transaction.paid_at) ??
    nonEmptyString(purchaseRecord.created_at) ??
    nonEmptyString(transaction.created_at) ??
    new Date().toISOString()

  // 9. Return ONLY the assigned voucher's credentials and safe purchase metadata
  return jsonResponse({
    purchaseId: String(purchaseRecord.id),
    code,
    password,
    packageName,
    purchasedAt,
  })
})
