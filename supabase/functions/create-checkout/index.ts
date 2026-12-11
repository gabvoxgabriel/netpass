import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
}

const NOVAC_INITIATE_URL = 'https://api.novacpayment.com/api/v1/initiate'
const HOLD_MINUTES = 15

interface CreateCheckoutBody {
  packageId?: unknown
  package_id?: unknown
  idempotencyKey?: unknown
  idempotency_key?: unknown
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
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

function generateReference(): string {
  // Guaranteed >= 24 characters (30 chars), satisfying Novac's >= 16-char transactionReference rule.
  return `NETPASS-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`
}

function computeExpiresAt(createdAtIso: string, holdMinutes = HOLD_MINUTES): string {
  const createdMs = Date.parse(createdAtIso)
  const baseMs = Number.isFinite(createdMs) ? createdMs : Date.now()
  return new Date(baseMs + holdMinutes * 60_000).toISOString()
}

function resolveRedirectUrl(req: Request, transactionId: string): string {
  const requestOrigin = req.headers.get('origin')?.trim() || ''
  const configuredOrigin =
    Deno.env.get('APP_URL')?.trim() ||
    Deno.env.get('SITE_URL')?.trim() ||
    Deno.env.get('PUBLIC_APP_URL')?.trim() ||
    ''

  const rawBase =
    requestOrigin && /^https?:\/\//i.test(requestOrigin)
      ? requestOrigin
      : configuredOrigin && /^https?:\/\//i.test(configuredOrigin)
        ? configuredOrigin
        : 'http://localhost:5173'

  const cleanBase = rawBase.replace(/\/+$/, '')
  return `${cleanBase}/app/purchases/${encodeURIComponent(transactionId)}`
}

function splitFullName(fullName: string | null): { firstName: string; lastName: string } {
  const parts = (fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  const firstName = parts[0] || 'Student'
  const lastName = parts.slice(1).join(' ') || 'User'
  return { firstName, lastName }
}

function pickNonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
  }
  return null
}

function sanitizeGatewayMessage(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  // Scrub any accidental key or bearer token before logging or returning to clients.
  const redacted = trimmed
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\bnc_(?:test|live)(?:pk|sk)_[A-Za-z0-9_-]+/gi, '[REDACTED_KEY]')
    .replace(/\s+/g, ' ')
  return redacted.slice(0, 200)
}

function extractReservedVoucherId(rpcData: unknown): string | null {
  if (typeof rpcData === 'string' && rpcData.trim()) {
    return rpcData.trim()
  }

  if (typeof rpcData === 'number' && Number.isFinite(rpcData)) {
    return String(rpcData)
  }

  if (Array.isArray(rpcData)) {
    if (rpcData.length === 0) return null
    return extractReservedVoucherId(rpcData[0])
  }

  if (rpcData && typeof rpcData === 'object') {
    const record = rpcData as Record<string, unknown>
    const candidate =
      record.voucher_id ??
      record.id ??
      record.reserved_voucher_id ??
      record.voucherId ??
      record.reserve_voucher_for_order
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return String(candidate)
    }
  }

  return null
}

function extractNovacCheckoutUrl(novacJson: unknown): string | null {
  if (!novacJson || typeof novacJson !== 'object') return null
  const root = novacJson as Record<string, unknown>
  const nested =
    root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null

  const candidates = [
    nested?.paymentRedirectUrl,
    root.paymentRedirectUrl,
    nested?.checkoutUrl,
    root.checkoutUrl,
    nested?.checkout_url,
    root.checkout_url,
    nested?.authorizationUrl,
    nested?.authorization_url,
    nested?.paymentUrl,
    nested?.payment_url,
    nested?.link,
    root.authorizationUrl,
    root.authorization_url,
    root.paymentUrl,
    root.payment_url,
    root.link,
  ]

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate.trim())) {
      return candidate.trim()
    }
  }

  return null
}

function flattenValidationErrors(errors: unknown): string | null {
  if (!errors) return null
  if (typeof errors === 'string') return sanitizeGatewayMessage(errors)
  if (Array.isArray(errors)) {
    const parts = errors
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
    return parts.length > 0 ? sanitizeGatewayMessage(parts.join('; ')) : null
  }
  if (typeof errors === 'object') {
    const parts: string[] = []
    for (const [field, value] of Object.entries(errors as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        const msgs = value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        if (msgs.length > 0) parts.push(`${field}: ${msgs.join(', ')}`)
      } else if (typeof value === 'string' && value.trim()) {
        parts.push(`${field}: ${value.trim()}`)
      }
    }
    return parts.length > 0 ? sanitizeGatewayMessage(parts.join('; ')) : null
  }
  return null
}

function extractNovacMessage(novacJson: unknown, rawText: string | null): string | null {
  if (novacJson && typeof novacJson === 'object') {
    const root = novacJson as Record<string, unknown>
    const nested =
      root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null

    const validationDetail =
      flattenValidationErrors(root.errors) ?? flattenValidationErrors(nested?.errors)

    const candidates = [
      root.message,
      root.error,
      root.title,
      nested?.statusMessage,
      nested?.message,
      nested?.error,
    ]
    for (const candidate of candidates) {
      const cleaned = sanitizeGatewayMessage(candidate)
      if (cleaned) {
        return validationDetail && !cleaned.includes(validationDetail)
          ? sanitizeGatewayMessage(`${cleaned} (${validationDetail})`)
          : cleaned
      }
    }

    if (validationDetail) {
      return validationDetail
    }
  }

  if (rawText && !/^</.test(rawText.trim())) {
    return sanitizeGatewayMessage(rawText)
  }

  return null
}

async function invokeReserveVoucherForOrder(
  supabaseAdmin: SupabaseClient,
  transactionId: string,
  packageId: string,
  holdMinutes: number,
): Promise<{
  data: unknown
  error: { code?: string; message?: string; details?: string; hint?: string } | null
}> {
  // Primary signature matches the SQL migration:
  // reserve_voucher_for_order(p_transaction_id, p_package_id, p_hold_minutes).
  // Only fall back if PostgREST reports PGRST202 (function signature mismatch in schema cache).
  const signatureAttempts: Array<Record<string, unknown>> = [
    {
      p_transaction_id: transactionId,
      p_package_id: packageId,
      p_hold_minutes: holdMinutes,
    },
    {
      p_transaction_id: transactionId,
      p_package_id: packageId,
    },
    {
      transaction_id: transactionId,
      package_id: packageId,
      hold_minutes: holdMinutes,
    },
    {
      transaction_id: transactionId,
      package_id: packageId,
    },
  ]

  let lastResult: {
    data: unknown
    error: { code?: string; message?: string; details?: string; hint?: string } | null
  } = {
    data: null,
    error: { message: 'Unable to invoke reserve_voucher_for_order.' },
  }

  for (const args of signatureAttempts) {
    const result = await supabaseAdmin.rpc('reserve_voucher_for_order', args)
    lastResult = result
    if (!result.error || result.error.code !== 'PGRST202') {
      return result
    }
  }

  return lastResult
}

async function hasAvailableVoucherStock(
  supabaseAdmin: SupabaseClient,
  packageId: string,
): Promise<boolean | null> {
  const { count, error } = await supabaseAdmin
    .from('vouchers')
    .select('id', { count: 'exact', head: true })
    .eq('package_id', packageId)
    .eq('status', 'available')

  if (error || typeof count !== 'number') {
    return null
  }
  return count > 0
}

async function releaseVoucherReservation(
  supabaseAdmin: SupabaseClient,
  voucherId: string,
): Promise<void> {
  // Attempt to clear reservation fields cleanly; fall back to status-only reset if columns differ.
  const fullReset = await supabaseAdmin
    .from('vouchers')
    .update({
      status: 'available',
      reserved_until: null,
      reserved_for_transaction_id: null,
    })
    .eq('id', voucherId)
    .eq('status', 'reserved')

  if (fullReset.error && fullReset.error.code === '42703') {
    const midReset = await supabaseAdmin
      .from('vouchers')
      .update({
        status: 'available',
        reserved_until: null,
      })
      .eq('id', voucherId)
      .eq('status', 'reserved')

    if (midReset.error && midReset.error.code === '42703') {
      await supabaseAdmin
        .from('vouchers')
        .update({ status: 'available' })
        .eq('id', voucherId)
        .eq('status', 'reserved')
    }
  }

  // Also trigger the standard expired reservation sweep as a safeguard.
  try {
    await supabaseAdmin.rpc('release_expired_reservations')
  } catch {
    // Non-fatal cleanup safeguard
  }
}

Deno.serve(async (req: Request) => {
  // 1. Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()
  const novacPublicKey = Deno.env.get('NOVAC_PUBLIC_KEY')?.trim()

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[create-checkout] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.')
    return jsonResponse({ error: 'Supabase backend environment is not configured.' }, 500)
  }

  if (!novacPublicKey) {
    console.error('[create-checkout] Missing NOVAC_PUBLIC_KEY environment variable.')
    return jsonResponse({ error: 'Payment gateway environment is not configured.' }, 500)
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

  const customerEmail = user.email?.trim()
  if (!customerEmail) {
    return jsonResponse(
      { error: 'An email address on your account is required to initialize checkout.' },
      400,
    )
  }

  // 3. Parse { packageId, idempotencyKey } — NEVER trust any client-supplied price or amount
  let body: CreateCheckoutBody
  try {
    body = (await req.json()) as CreateCheckoutBody
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
  }

  const rawPackageId = body?.packageId ?? body?.package_id
  const rawIdempotencyKey = body?.idempotencyKey ?? body?.idempotency_key
  const packageId = typeof rawPackageId === 'string' ? rawPackageId.trim() : ''
  const idempotencyKey = typeof rawIdempotencyKey === 'string' ? rawIdempotencyKey.trim() : ''

  if (!packageId) {
    return jsonResponse({ error: 'Missing required field: packageId.' }, 400)
  }

  if (!idempotencyKey || idempotencyKey.length > 128) {
    return jsonResponse({ error: 'Missing or invalid field: idempotencyKey.' }, 400)
  }

  // 4. Enforce idempotency on (user_id, idempotency_key)
  const { data: existingTx, error: existingTxError } = await supabaseAdmin
    .from('transactions')
    .select('id, package_id, status, provider_reference, created_at')
    .eq('user_id', user.id)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle()

  if (existingTxError) {
    console.error('[create-checkout] Idempotency lookup failed:', {
      code: existingTxError.code,
      message: existingTxError.message,
    })
    return jsonResponse({ error: 'Unable to verify checkout idempotency.' }, 500)
  }

  if (existingTx) {
    if (existingTx.status === 'pending') {
      if (String(existingTx.package_id) !== packageId) {
        return jsonResponse(
          { error: 'Idempotency key was already used for a different package.' },
          409,
        )
      }

      return jsonResponse({
        transactionId: String(existingTx.id),
        reference: String(existingTx.provider_reference ?? ''),
        status: 'pending',
        checkoutUrl: null,
        expiresAt: computeExpiresAt(String(existingTx.created_at)),
      })
    }

    return jsonResponse(
      {
        error: `This checkout request has already been processed with status "${String(existingTx.status)}". Please start a new checkout.`,
      },
      409,
    )
  }

  // 5. Look up authoritative active package & price_kobo from public.packages
  const { data: pkg, error: pkgError } = await supabaseAdmin
    .from('packages')
    .select('id, name, price_kobo, is_active')
    .eq('id', packageId)
    .eq('is_active', true)
    .maybeSingle()

  if (pkgError) {
    console.error('[create-checkout] Package lookup failed:', {
      packageId,
      code: pkgError.code,
      message: pkgError.message,
    })
    return jsonResponse({ error: 'Unable to verify package pricing right now.' }, 500)
  }

  if (!pkg) {
    return jsonResponse({ error: 'This voucher package is unavailable or no longer active.' }, 404)
  }

  const amountKobo = Number(pkg.price_kobo)
  const amountNaira = Math.round(amountKobo / 100)
  if (!Number.isInteger(amountKobo) || amountKobo <= 0 || !Number.isInteger(amountNaira) || amountNaira <= 0) {
    return jsonResponse({ error: 'Invalid server package price configuration.' }, 500)
  }

  // 6. Create pending transaction row in public.transactions
  const reference = generateReference()
  const { data: createdTx, error: insertTxError } = await supabaseAdmin
    .from('transactions')
    .insert({
      user_id: user.id,
      package_id: pkg.id,
      amount_kobo: amountKobo,
      currency: 'NGN',
      status: 'pending',
      provider: 'novac',
      provider_reference: reference,
      idempotency_key: idempotencyKey,
    })
    .select('id, provider_reference, created_at')
    .single()

  if (insertTxError) {
    // Handle concurrent duplicate idempotency_key race safely
    if (insertTxError.code === '23505') {
      const { data: racedTx } = await supabaseAdmin
        .from('transactions')
        .select('id, status, provider_reference, created_at')
        .eq('user_id', user.id)
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle()

      if (racedTx && racedTx.status === 'pending') {
        return jsonResponse({
          transactionId: String(racedTx.id),
          reference: String(racedTx.provider_reference ?? ''),
          status: 'pending',
          checkoutUrl: null,
          expiresAt: computeExpiresAt(String(racedTx.created_at)),
        })
      }
    }

    console.error('[create-checkout] Transaction insert failed:', {
      packageId: pkg.id,
      code: insertTxError.code,
      message: insertTxError.message,
      details: insertTxError.details,
    })
    return jsonResponse({ error: 'Unable to create checkout transaction.' }, 500)
  }

  const transactionId = String(createdTx.id)
  const expiresAt = computeExpiresAt(String(createdTx.created_at), HOLD_MINUTES)

  // Sweep any expired voucher reservations before attempting atomic reservation.
  try {
    await supabaseAdmin.rpc('release_expired_reservations')
  } catch {
    // Non-fatal safeguard
  }

  // 7. Atomically reserve an available voucher for this order
  const { data: reserveData, error: reserveError } = await invokeReserveVoucherForOrder(
    supabaseAdmin,
    transactionId,
    String(pkg.id),
    HOLD_MINUTES,
  )

  const reservedVoucherId = extractReservedVoucherId(reserveData)

  if (reserveError || !reservedVoucherId) {
    await supabaseAdmin
      .from('transactions')
      .update({ status: 'failed' })
      .eq('id', transactionId)

    const errorMessage = reserveError?.message || ''
    const hasStock = reserveError ? await hasAvailableVoucherStock(supabaseAdmin, String(pkg.id)) : false
    const isOutOfStock =
      !reserveError ||
      hasStock === false ||
      /out of stock|no available voucher|no voucher|insufficient stock|not enough stock|no_stock/i.test(
        errorMessage,
      )

    if (reserveError) {
      console.error('[create-checkout] reserve_voucher_for_order failed:', {
        transactionId,
        packageId: pkg.id,
        code: reserveError.code ?? null,
        message: reserveError.message ?? null,
        details: reserveError.details ?? null,
        hint: reserveError.hint ?? null,
        hasStock,
      })
    }

    if (isOutOfStock) {
      return jsonResponse({ error: 'No vouchers currently in stock for this package.' }, 409)
    }

    return jsonResponse(
      {
        error:
          'Unable to reserve a voucher for your order right now. Please try again shortly.',
      },
      500,
    )
  }

  // 8. Resolve customer details from public.profiles / auth metadata for Novac checkoutCustomerData
  let profileFullName: string | null = null
  let profilePhone: string | null = null

  const profileQuery = await supabaseAdmin
    .from('profiles')
    .select('full_name, phone')
    .eq('id', user.id)
    .maybeSingle()

  if (!profileQuery.error) {
    profileFullName = pickNonEmptyString(profileQuery.data?.full_name)
    profilePhone = pickNonEmptyString(profileQuery.data?.phone)
  } else if (profileQuery.error.code === '42703') {
    const fallbackProfileQuery = await supabaseAdmin
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle()
    profileFullName = pickNonEmptyString(fallbackProfileQuery.data?.full_name)
  }

  const metaFullName = pickNonEmptyString(user.user_metadata?.full_name, user.user_metadata?.name)
  const { firstName, lastName } = splitFullName(profileFullName ?? metaFullName)
  const phoneNumber =
    pickNonEmptyString(
      profilePhone,
      user.phone,
      user.user_metadata?.phone_number,
      user.user_metadata?.phoneNumber,
      user.user_metadata?.phone,
    ) ?? '08000000000'

  const packageName = pickNonEmptyString(pkg.name) ?? 'INTECU Internet Voucher'

  // 9. Initialize Novac hosted checkout session (integer Naira = amount_kobo / 100)
  const redirectUrl = resolveRedirectUrl(req, transactionId)

  let checkoutUrl: string | null = null
  let novacHttpStatus: number | null = null
  let novacErrorMessage: string | null = null

  try {
    const novacResponse = await fetch(NOVAC_INITIATE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${novacPublicKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        transactionReference: reference,
        amount: amountNaira,
        currency: 'NGN',
        redirectUrl,
        checkoutCustomerData: {
          email: customerEmail,
          firstName,
          lastName,
          phoneNumber,
        },
        checkoutCustomizationData: {
          logoUrl: '',
          paymentDescription: packageName,
          checkoutModalTitle: 'NETPASS Voucher Checkout',
        },
      }),
    })

    novacHttpStatus = novacResponse.status
    const rawNovacText = await novacResponse.text().catch(() => '')
    let novacJson: unknown = null
    if (rawNovacText) {
      try {
        novacJson = JSON.parse(rawNovacText)
      } catch {
        novacJson = null
      }
    }

    const payloadRecord =
      novacJson && typeof novacJson === 'object'
        ? (novacJson as Record<string, unknown>)
        : null
    const payloadNested =
      payloadRecord?.data && typeof payloadRecord.data === 'object'
        ? (payloadRecord.data as Record<string, unknown>)
        : null

    if (novacResponse.ok && payloadRecord?.status !== false) {
      checkoutUrl = extractNovacCheckoutUrl(novacJson)
    }

    if (!novacResponse.ok || !checkoutUrl) {
      novacErrorMessage = extractNovacMessage(novacJson, rawNovacText)
      // Log exact HTTP status and sanitized error message only; never log API keys or raw payload.
      console.error('[create-checkout] Novac /api/v1/initiate failed:', {
        reference,
        transactionId,
        httpStatus: novacHttpStatus,
        gatewayOk: payloadRecord?.status ?? null,
        statusCode: payloadNested?.statusCode ?? null,
        message: novacErrorMessage ?? 'No paymentRedirectUrl in Novac response.',
      })
    }
  } catch (err) {
    checkoutUrl = null
    const networkReason = sanitizeGatewayMessage(err instanceof Error ? err.message : String(err))
    console.error('[create-checkout] Novac /api/v1/initiate network error:', {
      reference,
      transactionId,
      httpStatus: novacHttpStatus,
      message: networkReason ?? 'Network request failed',
    })
  }

  if (!checkoutUrl) {
    // Roll back voucher reservation and mark transaction failed so stock is never leaked
    await releaseVoucherReservation(supabaseAdmin, reservedVoucherId)
    await supabaseAdmin
      .from('transactions')
      .update({ status: 'failed' })
      .eq('id', transactionId)

    const clientError = novacErrorMessage
      ? `Payment gateway initialization failed: ${novacErrorMessage}`
      : 'Unable to initialize payment checkout with the payment gateway right now. Please try again shortly.'

    return jsonResponse({ error: clientError }, 502)
  }

  // 10. Return authoritative pending checkout session
  return jsonResponse({
    transactionId,
    reference,
    status: 'pending',
    authoritativeAmountKobo: amountKobo,
    packageId: String(pkg.id),
    packageName: String(pkg.name),
    checkoutUrl,
    expiresAt,
  })
})
