import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-novac-signature, novac-signature, x-webhook-signature, x-signature, verif-hash, x-verif-hash',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const DEFAULT_NOVAC_BASE_URL = 'https://api.novacpayment.com'
const MAX_PAYLOAD_BYTES = 1_048_576 // 1 MiB
const RE_RESERVE_HOLD_MINUTES = 15

type CanonicalOutcome = 'paid' | 'failed' | 'expired' | 'pending' | 'refunded' | 'unknown'

interface TransactionRow {
  id: string
  user_id: string
  package_id: string
  quantity?: number | null
  amount_kobo: number
  currency: string | null
  status: string
  provider: string | null
  provider_reference: string
  created_at: string
  paid_at?: string | null
}

interface VerifiedNovacResult {
  ok: boolean
  httpStatus: number
  transientError: boolean
  rawStatus: string | null
  outcome: CanonicalOutcome
  reference: string | null
  amountMajor: number | null
  amountKobo: number | null
  currency: string | null
  paidAt: string | null
  gatewayCode: string | null
  gatewayMessage: string | null
  providerTransactionId: string | null
}

interface SignatureCheckResult {
  valid: boolean
  headerPresent: boolean
  headerName: string | null
  reason: string | null
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function sanitizeForLog(raw: unknown, maxLength = 240): string {
  const text =
    raw instanceof Error
      ? raw.message
      : typeof raw === 'string'
        ? raw
        : raw !== null && raw !== undefined
          ? String(raw)
          : ''

  const trimmed = text.trim()
  if (!trimmed) return 'Unknown error'

  // Scrub tokens, API keys, JWTs, secrets, and potential credential/voucher patterns before logging.
  const redacted = trimmed
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\bnc_(?:test|live)(?:pk|sk)_[A-Za-z0-9_-]+/gi, '[REDACTED_KEY]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .replace(/\b(?:sk|pk|whsec|sb_secret)_[A-Za-z0-9_-]{8,}\b/gi, '[REDACTED_SECRET]')
    .replace(
      /\b(password|secret|token|authorization|apikey|api_key|voucher[_\s-]?code)\s*[:=]\s*\S+/gi,
      '$1=[REDACTED]',
    )
    .replace(/\s+/g, ' ')

  return redacted.slice(0, maxLength)
}

function logAndReturnError(
  step: string,
  status: number,
  clientMessage: string,
  meta: Record<string, string | number | boolean | null | undefined> = {},
): Response {
  const safeMeta: Record<string, string | number | boolean | null> = {}
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined) continue
    if (typeof value === 'string') {
      safeMeta[key] = sanitizeForLog(value, 200)
    } else {
      safeMeta[key] = value
    }
  }

  console.error('[payment-webhook] Request failed:', {
    step,
    status,
    error: sanitizeForLog(clientMessage),
    ...safeMeta,
  })

  return jsonResponse({ error: clientMessage }, status)
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function pickNonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value)
    }
  }
  return null
}

function parsePositiveNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value
    }
    if (typeof value === 'string' && value.trim().length > 0) {
      const cleaned = value.trim().replace(/,/g, '')
      const parsed = Number(cleaned)
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed
      }
    }
  }
  return null
}

function parseIsoTimestamp(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      const ms = Date.parse(value.trim())
      if (Number.isFinite(ms)) {
        return new Date(ms).toISOString()
      }
    }
  }
  return null
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /could not find the ['"]?[^'"]+['"]? column/i.test(error.message ?? '')
  )
}

function extractMissingColumnName(message: string | undefined): string | null {
  if (!message) return null
  const pgrstMatch = message.match(/could not find the ['"]([a-zA-Z0-9_]+)['"] column/i)
  if (pgrstMatch?.[1]) return pgrstMatch[1]
  const pgMatch = message.match(/column ['"]([a-zA-Z0-9_]+)['"] of relation/i)
  if (pgMatch?.[1]) return pgMatch[1]
  return null
}

function normalizeGatewayStatus(raw: string | null): CanonicalOutcome {
  if (!raw) return 'unknown'
  const normalized = raw.trim().toLowerCase()

  if (
    normalized === 'successful' ||
    normalized === 'success' ||
    normalized === 'succeeded' ||
    normalized === 'paid' ||
    normalized === 'completed' ||
    normalized === 'approved' ||
    normalized === 'charge.success' ||
    normalized === 'payment.success' ||
    normalized === 'payment.successful' ||
    normalized === 'transaction.successful' ||
    normalized === 'transaction.success'
  ) {
    return 'paid'
  }

  if (
    normalized === 'failed' ||
    normalized === 'fail' ||
    normalized === 'declined' ||
    normalized === 'rejected' ||
    normalized === 'error' ||
    normalized === 'reversed' ||
    normalized === 'charge.failed' ||
    normalized === 'payment.failed' ||
    normalized === 'transaction.failed'
  ) {
    return 'failed'
  }

  if (
    normalized === 'expired' ||
    normalized === 'timeout' ||
    normalized === 'timed_out' ||
    normalized === 'timedout' ||
    normalized === 'cancelled' ||
    normalized === 'canceled' ||
    normalized === 'abandoned' ||
    normalized === 'voided' ||
    normalized === 'charge.expired' ||
    normalized === 'payment.expired' ||
    normalized === 'payment.cancelled' ||
    normalized === 'transaction.expired' ||
    normalized === 'transaction.cancelled'
  ) {
    return 'expired'
  }

  if (normalized === 'refunded' || normalized === 'refund.processed') {
    return 'refunded'
  }

  if (
    normalized === 'pending' ||
    normalized === 'processing' ||
    normalized === 'initiated' ||
    normalized === 'ongoing' ||
    normalized === 'queued' ||
    normalized === 'open' ||
    normalized === 'new' ||
    normalized === 'created'
  ) {
    return 'pending'
  }

  return 'unknown'
}

function timingSafeEqualString(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const aBytes = encoder.encode(a)
  const bBytes = encoder.encode(b)
  const maxLen = Math.max(aBytes.length, bBytes.length)
  let diff = aBytes.length ^ bBytes.length
  for (let i = 0; i < maxLen; i += 1) {
    const aByte = i < aBytes.length ? aBytes[i] : 0
    const bByte = i < bBytes.length ? bBytes[i] : 0
    diff |= aByte ^ bByte
  }
  return diff === 0
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

async function computeHmac(
  algorithm: 'SHA-256' | 'SHA-512',
  secret: string,
  payload: string,
): Promise<{ hex: string; base64: string }> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign'],
  )
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  const bytes = new Uint8Array(signatureBuffer)
  return {
    hex: bytesToHex(bytes),
    base64: bytesToBase64(bytes),
  }
}

function extractSignatureHeader(req: Request): { headerName: string; value: string } | null {
  const headerCandidates = [
    'x-novac-signature',
    'novac-signature',
    'x-webhook-signature',
    'x-signature',
    'verif-hash',
    'x-verif-hash',
    'x-novac-hash',
  ]

  for (const headerName of headerCandidates) {
    const value = req.headers.get(headerName)?.trim()
    if (value) {
      return { headerName, value }
    }
  }

  return null
}

async function verifyWebhookSignature(
  req: Request,
  rawBody: string,
  secret: string,
): Promise<SignatureCheckResult> {
  const header = extractSignatureHeader(req)
  if (!header) {
    return {
      valid: false,
      headerPresent: false,
      headerName: null,
      reason: 'Missing webhook signature header',
    }
  }

  const rawSignature = header.value.trim()
  if (!rawSignature) {
    return {
      valid: false,
      headerPresent: true,
      headerName: header.headerName,
      reason: 'Empty webhook signature header',
    }
  }

  try {
    // Support static shared-secret verification headers (e.g. verif-hash) when explicitly sent.
    if (
      header.headerName === 'verif-hash' ||
      header.headerName === 'x-verif-hash' ||
      header.headerName === 'x-novac-hash'
    ) {
      if (timingSafeEqualString(rawSignature, secret)) {
        return { valid: true, headerPresent: true, headerName: header.headerName, reason: null }
      }
    }

    // Support structured timestamped signatures such as "t=1700000000,v1=<hex>"
    if (rawSignature.includes(',') && rawSignature.includes('=')) {
      const parts = new Map<string, string>()
      for (const segment of rawSignature.split(',')) {
        const idx = segment.indexOf('=')
        if (idx > 0) {
          parts.set(segment.slice(0, idx).trim().toLowerCase(), segment.slice(idx + 1).trim())
        }
      }

      const timestamp = parts.get('t')
      const v1 = parts.get('v1') ?? parts.get('sha256')
      if (v1) {
        const payloadsToCheck = timestamp ? [`${timestamp}.${rawBody}`, rawBody] : [rawBody]
        for (const candidatePayload of payloadsToCheck) {
          const hmac256 = await computeHmac('SHA-256', secret, candidatePayload)
          if (
            timingSafeEqualString(v1.toLowerCase(), hmac256.hex) ||
            timingSafeEqualString(v1, hmac256.base64)
          ) {
            return { valid: true, headerPresent: true, headerName: header.headerName, reason: null }
          }
        }
        return {
          valid: false,
          headerPresent: true,
          headerName: header.headerName,
          reason: 'Timestamped HMAC signature mismatch',
        }
      }
    }

    // Support explicit algorithm prefixes: "sha256=<digest>" or "sha512=<digest>"
    const sha256PrefixMatch = rawSignature.match(/^sha256=(.+)$/i)
    if (sha256PrefixMatch) {
      const provided = sha256PrefixMatch[1].trim()
      const hmac256 = await computeHmac('SHA-256', secret, rawBody)
      const matched =
        timingSafeEqualString(provided.toLowerCase(), hmac256.hex) ||
        timingSafeEqualString(provided, hmac256.base64)
      return {
        valid: matched,
        headerPresent: true,
        headerName: header.headerName,
        reason: matched ? null : 'HMAC-SHA256 signature mismatch',
      }
    }

    const sha512PrefixMatch = rawSignature.match(/^sha512=(.+)$/i)
    if (sha512PrefixMatch) {
      const provided = sha512PrefixMatch[1].trim()
      const hmac512 = await computeHmac('SHA-512', secret, rawBody)
      const matched =
        timingSafeEqualString(provided.toLowerCase(), hmac512.hex) ||
        timingSafeEqualString(provided, hmac512.base64)
      return {
        valid: matched,
        headerPresent: true,
        headerName: header.headerName,
        reason: matched ? null : 'HMAC-SHA512 signature mismatch',
      }
    }

    // Standard unprefixed HMAC-SHA256 / HMAC-SHA512 (hex or base64)
    const [hmac256, hmac512] = await Promise.all([
      computeHmac('SHA-256', secret, rawBody),
      computeHmac('SHA-512', secret, rawBody),
    ])

    const matched =
      timingSafeEqualString(rawSignature.toLowerCase(), hmac256.hex) ||
      timingSafeEqualString(rawSignature, hmac256.base64) ||
      timingSafeEqualString(rawSignature.toLowerCase(), hmac512.hex) ||
      timingSafeEqualString(rawSignature, hmac512.base64)

    return {
      valid: matched,
      headerPresent: true,
      headerName: header.headerName,
      reason: matched ? null : 'HMAC signature mismatch',
    }
  } catch (err) {
    return {
      valid: false,
      headerPresent: true,
      headerName: header.headerName,
      reason: `Signature verification error: ${sanitizeForLog(err, 120)}`,
    }
  }
}

function extractWebhookDetails(
  req: Request,
  payload: Record<string, unknown>,
): {
  providerReference: string | null
  explicitEventId: string | null
  eventType: string
  providerTransactionId: string | null
} {
  const data = asRecord(payload.data)
  const tx = asRecord(payload.transaction) ?? asRecord(data?.transaction)

  // Prioritize Novac's canonical fields first:
  // payload?.data?.transactionReference ?? payload?.data?.reference ?? payload?.transactionReference ?? payload?.reference
  const providerReference = pickNonEmptyString(
    data?.transactionReference,
    data?.reference,
    payload.transactionReference,
    payload.reference,
    data?.transaction_reference,
    data?.tx_ref,
    data?.txRef,
    tx?.transactionReference,
    tx?.transaction_reference,
    tx?.reference,
    payload.transaction_reference,
    payload.tx_ref,
    payload.txRef,
  )

  const explicitEventId = pickNonEmptyString(
    req.headers.get('x-novac-event-id'),
    req.headers.get('x-event-id'),
    req.headers.get('x-webhook-id'),
    payload.event_id,
    payload.eventId,
    payload.webhook_id,
    payload.webhookId,
    payload.notification_id,
    payload.notificationId,
    payload.id,
    data?.event_id,
    data?.eventId,
  )

  const providerTransactionId = pickNonEmptyString(
    data?.transactionId,
    data?.transaction_id,
    data?.id,
    tx?.id,
    payload.transactionId,
    payload.transaction_id,
  )

  const notify = typeof payload.notify === 'string' ? payload.notify.trim() : null
  const notifyType = typeof payload.notifyType === 'string' ? payload.notifyType.trim() : null
  const rawEventType =
    notify && notifyType
      ? `${notify}.${notifyType}`
      : pickNonEmptyString(
          payload.event,
          payload.event_type,
          payload.eventType,
          payload.type,
          notifyType,
          typeof data?.status === 'string' ? data.status : null,
          typeof tx?.status === 'string' ? tx.status : null,
          typeof payload.status === 'string' ? payload.status : null,
        ) ?? 'webhook.received'

  return {
    providerReference,
    explicitEventId,
    eventType: rawEventType.slice(0, 120),
    providerTransactionId,
  }
}

function resolveProviderEventId(
  explicitEventId: string | null,
  eventType: string,
  providerReference: string,
): string {
  if (explicitEventId) {
    return explicitEventId.slice(0, 200)
  }

  const normalizedType =
    eventType.trim().toLowerCase().replace(/\s+/g, '_') || 'webhook.received'
  return `${normalizedType}:${providerReference}`.slice(0, 200)
}

async function verifyTransactionWithNovac(
  reference: string,
  novacSecretKey: string,
): Promise<VerifiedNovacResult> {
  const configuredBase = Deno.env.get('NOVAC_API_BASE_URL')?.trim()
  const baseUrl =
    configuredBase && /^https?:\/\//i.test(configuredBase)
      ? configuredBase.replace(/\/+$/, '')
      : DEFAULT_NOVAC_BASE_URL

  const encodedRef = encodeURIComponent(reference)
  const endpoints = [
    `${baseUrl}/api/v1/checkout/${encodedRef}/verify`,
    `${baseUrl}/api/v1/transaction/${encodedRef}/verify`,
  ]

  let lastHttpStatus = 502
  let sawTransientError = false
  let lastGatewayMessage: string | null = null

  for (let i = 0; i < endpoints.length; i += 1) {
    const endpoint = endpoints[i]
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${novacSecretKey}`,
          Accept: 'application/json',
        },
      })
    } catch (err) {
      sawTransientError = true
      lastGatewayMessage = sanitizeForLog(err, 160)
      continue
    }

    lastHttpStatus = response.status

    const rawText = await response.text().catch(() => '')
    let parsedJson: unknown = null
    if (rawText) {
      try {
        parsedJson = JSON.parse(rawText)
      } catch {
        parsedJson = null
      }
    }
    const parsed = asRecord(parsedJson)

    // Fall back to the secondary verification path if the first endpoint returns 404/405.
    if ((response.status === 404 || response.status === 405) && i < endpoints.length - 1) {
      lastGatewayMessage =
        pickNonEmptyString(parsed?.message, parsed?.error) ??
        (rawText && !/^</.test(rawText.trim()) ? sanitizeForLog(rawText, 160) : null)
      continue
    }

    if (response.status >= 500 || response.status === 429) {
      sawTransientError = true
      lastGatewayMessage =
        pickNonEmptyString(parsed?.message, parsed?.error) ?? `HTTP ${response.status}`
      continue
    }

    if (!response.ok || !parsed) {
      const errorMsg =
        pickNonEmptyString(parsed?.message, parsed?.error, parsed?.title) ??
        (rawText && !/^</.test(rawText.trim()) ? sanitizeForLog(rawText, 160) : null)
      return {
        ok: false,
        httpStatus: response.status,
        transientError: false,
        rawStatus: null,
        outcome: 'unknown',
        reference: null,
        amountMajor: null,
        amountKobo: null,
        currency: null,
        paidAt: null,
        gatewayCode: null,
        gatewayMessage: errorMsg ? sanitizeForLog(errorMsg, 180) : null,
        providerTransactionId: null,
      }
    }

    const data = asRecord(parsed.data) ?? asRecord(parsed.transaction) ?? parsed
    const nestedTx = asRecord(data.transaction)

    if (parsed.status === false && !asRecord(parsed.data)) {
      const msg = pickNonEmptyString(parsed.message, parsed.error)
      return {
        ok: false,
        httpStatus: response.status,
        transientError: false,
        rawStatus: null,
        outcome: 'unknown',
        reference: null,
        amountMajor: null,
        amountKobo: null,
        currency: null,
        paidAt: null,
        gatewayCode: null,
        gatewayMessage: msg ? sanitizeForLog(msg, 180) : null,
        providerTransactionId: null,
      }
    }

    const rawStatus = pickNonEmptyString(
      typeof data.status === 'string' ? data.status : null,
      typeof data.transactionStatus === 'string' ? data.transactionStatus : null,
      typeof data.transaction_status === 'string' ? data.transaction_status : null,
      typeof data.paymentStatus === 'string' ? data.paymentStatus : null,
      typeof data.payment_status === 'string' ? data.payment_status : null,
      typeof nestedTx?.status === 'string' ? nestedTx.status : null,
      typeof nestedTx?.transactionStatus === 'string' ? nestedTx.transactionStatus : null,
      typeof parsed.status === 'string' ? parsed.status : null,
    )

    const verifiedRef = pickNonEmptyString(
      data.transactionReference,
      data.reference,
      data.transaction_reference,
      data.tx_ref,
      data.txRef,
      nestedTx?.transactionReference,
      nestedTx?.reference,
      parsed.transactionReference,
      parsed.reference,
    )

    // Prefer order `amount` over `chargedAmount` (which can include gateway convenience fees).
    const amountMajor = parsePositiveNumber(
      data.amount,
      data.orderAmount,
      data.order_amount,
      data.amountPaid,
      data.amount_paid,
      nestedTx?.amount,
      parsed.amount,
    )
    const amountKobo = amountMajor !== null ? Math.round(amountMajor * 100) : null

    const currency = pickNonEmptyString(
      data.currency,
      data.currencyCode,
      data.currency_code,
      nestedTx?.currency,
      parsed.currency,
    )

    const paidAt = parseIsoTimestamp(
      data.paidAt,
      data.paid_at,
      data.completedAt,
      data.completed_at,
      data.transactionDate,
      data.updatedAt,
      data.updated_at,
      nestedTx?.paidAt,
      nestedTx?.paid_at,
    )

    const gatewayMsg = pickNonEmptyString(
      data.gatewayResponseMessage,
      data.responseMessage,
      nestedTx?.gatewayResponseMessage,
      parsed.message,
    )

    return {
      ok: true,
      httpStatus: response.status,
      transientError: false,
      rawStatus,
      outcome: normalizeGatewayStatus(rawStatus),
      reference: verifiedRef,
      amountMajor,
      amountKobo,
      currency: currency ? currency.toUpperCase() : null,
      paidAt,
      gatewayCode: pickNonEmptyString(
        data.gatewayResponseCode,
        data.responseCode,
        nestedTx?.gatewayResponseCode,
      ),
      gatewayMessage: gatewayMsg ? sanitizeForLog(gatewayMsg, 180) : null,
      providerTransactionId: pickNonEmptyString(
        data.transactionId,
        data.transaction_id,
        data.id,
        nestedTx?.id,
      ),
    }
  }

  return {
    ok: false,
    httpStatus: lastHttpStatus,
    transientError: sawTransientError || lastHttpStatus >= 500 || lastHttpStatus === 429,
    rawStatus: null,
    outcome: 'unknown',
    reference: null,
    amountMajor: null,
    amountKobo: null,
    currency: null,
    paidAt: null,
    gatewayCode: null,
    gatewayMessage: lastGatewayMessage ? sanitizeForLog(lastGatewayMessage, 180) : null,
    providerTransactionId: null,
  }
}

async function recordPaymentEvent(
  supabaseAdmin: SupabaseClient,
  params: {
    providerEventId: string
    providerReference: string
    transactionId: string
    eventType: string
    payload: Record<string, unknown>
  },
): Promise<{
  status: 'inserted' | 'duplicate' | 'error'
  errorCode?: string
  errorMessage?: string
}> {
  // Dynamically strip any optional columns absent from the current payment_events schema
  // (handling both Postgres 42703 and PostgREST PGRST204 schema cache errors).
  const candidate: Record<string, unknown> = {
    provider: 'novac',
    provider_event_id: params.providerEventId,
    event_type: params.eventType,
    provider_reference: params.providerReference,
    transaction_id: params.transactionId,
    payload: params.payload,
  }

  let lastErrorCode: string | undefined
  let lastErrorMessage: string | undefined

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { error } = await supabaseAdmin.from('payment_events').insert(candidate)

    if (!error) {
      return { status: 'inserted' }
    }

    // Unique violation on provider_event_id => idempotent duplicate delivery
    if (error.code === '23505') {
      return { status: 'duplicate' }
    }

    lastErrorCode = error.code
    lastErrorMessage = sanitizeForLog(error.message)

    if (!isMissingColumnError(error)) {
      return {
        status: 'error',
        errorCode: lastErrorCode,
        errorMessage: lastErrorMessage,
      }
    }

    const missingCol = extractMissingColumnName(error.message)
    if (missingCol && missingCol !== 'provider_event_id' && missingCol in candidate) {
      delete candidate[missingCol]
      continue
    }

    // Fallback stripping order if the missing column name could not be parsed from the message.
    const removableCols = ['provider_reference', 'transaction_id', 'event_type', 'provider', 'payload']
    const nextToRemove = removableCols.find((col) => col in candidate)
    if (!nextToRemove) {
      break
    }
    delete candidate[nextToRemove]
  }

  return {
    status: 'error',
    errorCode: lastErrorCode,
    errorMessage: lastErrorMessage,
  }
}

async function markPaymentEventProcessed(
  supabaseAdmin: SupabaseClient,
  providerEventId: string,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from('payment_events')
    .update({ processed_at: new Date().toISOString() })
    .eq('provider_event_id', providerEventId)

  if (error && !isMissingColumnError(error)) {
    console.warn('[payment-webhook] Unable to update payment_events.processed_at:', {
      code: error.code,
      message: sanitizeForLog(error.message),
    })
  }
}

async function removePaymentEventOnTransientFailure(
  supabaseAdmin: SupabaseClient,
  providerEventId: string,
): Promise<void> {
  try {
    await supabaseAdmin
      .from('payment_events')
      .delete()
      .eq('provider_event_id', providerEventId)
  } catch {
    // Non-fatal cleanup
  }
}

async function releaseTransactionReservation(
  supabaseAdmin: SupabaseClient,
  transactionId: string,
): Promise<void> {
  // Release any voucher currently reserved for this specific transaction without ever touching sold stock.
  const primaryReset = await supabaseAdmin
    .from('vouchers')
    .update({
      status: 'available',
      reserved_until: null,
      reserved_for_transaction_id: null,
    })
    .eq('reserved_for_transaction_id', transactionId)
    .eq('status', 'reserved')

  if (primaryReset.error && isMissingColumnError(primaryReset.error)) {
    const altColumnCandidates = ['reserved_by_transaction_id', 'transaction_id']
    for (const column of altColumnCandidates) {
      const attempt = await supabaseAdmin
        .from('vouchers')
        .update({
          status: 'available',
          reserved_until: null,
          [column]: null,
        })
        .eq(column, transactionId)
        .eq('status', 'reserved')

      if (!attempt.error) break
      if (isMissingColumnError(attempt.error)) {
        const statusOnly = await supabaseAdmin
          .from('vouchers')
          .update({ status: 'available' })
          .eq(column, transactionId)
          .eq('status', 'reserved')
        if (!statusOnly.error) break
      }
    }
  }

  // Run the standard expired reservation sweep as a safeguard.
  try {
    await supabaseAdmin.rpc('release_expired_reservations')
  } catch {
    // Non-fatal cleanup safeguard
  }
}

async function invokeReserveVoucherForOrder(
  supabaseAdmin: SupabaseClient,
  transactionId: string,
  packageId: string,
  holdMinutes: number,
  quantity: number,
): Promise<{ data: unknown; error: { code?: string; message?: string } | null }> {
  const signatureAttempts: Array<Record<string, unknown>> = [
    {
      p_transaction_id: transactionId,
      p_package_id: packageId,
      p_hold_minutes: holdMinutes,
      p_quantity: quantity,
    },
    {
      p_transaction_id: transactionId,
      p_package_id: packageId,
      p_quantity: quantity,
    },
  ]

  if (quantity === 1) {
    signatureAttempts.push(
      {
        p_transaction_id: transactionId,
        p_package_id: packageId,
        p_hold_minutes: holdMinutes,
      },
      {
        p_transaction_id: transactionId,
        p_package_id: packageId,
      },
    )
  }

  let lastResult: { data: unknown; error: { code?: string; message?: string } | null } = {
    data: null,
    error: { message: 'Unable to invoke reserve_voucher_for_order RPC.' },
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

async function invokeFinalizePaidOrder(
  supabaseAdmin: SupabaseClient,
  tx: TransactionRow,
  paidAt: string,
): Promise<{ data: unknown; error: { code?: string; message?: string } | null }> {
  const signatureAttempts: Array<Record<string, unknown>> = [
    { p_transaction_id: tx.id },
    { p_transaction_id: tx.id, p_paid_at: paidAt },
    { p_transaction_id: tx.id, p_provider_reference: tx.provider_reference },
    { p_provider_reference: tx.provider_reference },
    { transaction_id: tx.id },
    { transaction_id: tx.id, paid_at: paidAt },
    { provider_reference: tx.provider_reference },
  ]

  let lastResult: { data: unknown; error: { code?: string; message?: string } | null } = {
    data: null,
    error: { message: 'Unable to call finalize_paid_order RPC.' },
  }

  for (const args of signatureAttempts) {
    const result = await supabaseAdmin.rpc('finalize_paid_order', args)
    lastResult = result
    if (!result.error || result.error.code !== 'PGRST202') {
      return result
    }
  }

  return lastResult
}

function isStockOrReservationFailure(
  message: string | undefined,
  priorTxStatus?: string,
): boolean {
  if (!message) return false
  if (
    /no reserved voucher|reservation.*expir|out of stock|no available voucher|no voucher|voucher.*not.*found|fulfilment_exception|fulfillment_exception|cannot assign voucher|unable to assign/i.test(
      message,
    )
  ) {
    return true
  }
  if (
    priorTxStatus === 'expired' &&
    /expired|not pending|cannot finalize|invalid.*status/i.test(message)
  ) {
    return true
  }
  return false
}

function extractReservedVoucherIds(rpcData: unknown): string[] {
  if (typeof rpcData === 'string' && rpcData.trim()) {
    return [rpcData.trim()]
  }
  if (typeof rpcData === 'number' && Number.isFinite(rpcData)) {
    return [String(rpcData)]
  }
  if (Array.isArray(rpcData)) {
    const ids: string[] = []
    for (const item of rpcData) {
      ids.push(...extractReservedVoucherIds(item))
    }
    return Array.from(new Set(ids))
  }
  const record = asRecord(rpcData)
  if (record) {
    const candidate =
      record.voucher_ids ??
      record.voucherIds ??
      record.voucher_id ??
      record.id ??
      record.reserved_voucher_id ??
      record.voucherId ??
      record.reserve_voucher_for_order
    if (candidate !== undefined && candidate !== null) {
      return extractReservedVoucherIds(candidate)
    }
  }
  return []
}

async function markFulfilmentException(
  supabaseAdmin: SupabaseClient,
  transactionId: string,
  paidAt: string,
): Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }> {
  const { error } = await supabaseAdmin
    .from('transactions')
    .update({
      status: 'fulfilment_exception',
      paid_at: paidAt,
    })
    .eq('id', transactionId)

  if (!error) return { ok: true }

  if (isMissingColumnError(error)) {
    const fallback = await supabaseAdmin
      .from('transactions')
      .update({ status: 'fulfilment_exception' })
      .eq('id', transactionId)
    if (!fallback.error) return { ok: true }
    return {
      ok: false,
      errorCode: fallback.error.code,
      errorMessage: sanitizeForLog(fallback.error.message),
    }
  }

  return {
    ok: false,
    errorCode: error.code,
    errorMessage: sanitizeForLog(error.message),
  }
}

async function loadPurchasesForTransaction(
  supabaseAdmin: SupabaseClient,
  transactionId: string,
): Promise<Array<{ id: string; voucher_id: string | null }>> {
  const { data, error } = await supabaseAdmin
    .from('purchases')
    .select('id, voucher_id')
    .eq('transaction_id', transactionId)
    .order('created_at', { ascending: true })

  if (error || !data) return []
  return data.map((row) => ({
    id: String(row.id),
    voucher_id: row.voucher_id ? String(row.voucher_id) : null,
  }))
}

Deno.serve(async (req: Request) => {
  let currentStep = 'request_init'

  try {
    // 1. Handle CORS preflight & enforce POST
    currentStep = 'method_check'
    if (req.method === 'OPTIONS') {
      return new Response('ok', { status: 200, headers: CORS_HEADERS })
    }

    if (req.method !== 'POST') {
      return logAndReturnError('method_check', 405, 'Method not allowed. Use POST.', {
        method: req.method,
      })
    }

    // 2. Validate required backend environment variables (NOVAC_WEBHOOK_SECRET is optional)
    currentStep = 'env_check'
    const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()
    const novacSecretKey = Deno.env.get('NOVAC_SECRET_KEY')?.trim()
    const novacWebhookSecret =
      Deno.env.get('NOVAC_WEBHOOK_SECRET')?.trim() ||
      Deno.env.get('NOVAC_SIGNING_SECRET')?.trim() ||
      Deno.env.get('NOVAC_WEBHOOK_HASH')?.trim() ||
      ''

    if (!supabaseUrl || !serviceRoleKey) {
      return logAndReturnError(
        'env_check',
        500,
        'Supabase backend environment is not configured.',
        {
          hasSupabaseUrl: Boolean(supabaseUrl),
          hasServiceRoleKey: Boolean(serviceRoleKey),
        },
      )
    }

    if (!novacSecretKey) {
      return logAndReturnError(
        'env_check',
        500,
        'Payment verification environment is not configured.',
        { hasNovacSecretKey: false },
      )
    }

    // 3. Read raw body once for signature verification & JSON parsing
    currentStep = 'read_body'
    let rawBody: string
    try {
      rawBody = await req.text()
    } catch (err) {
      return logAndReturnError('read_body', 400, 'Unable to read request body.', {
        detail: sanitizeForLog(err),
      })
    }

    if (!rawBody || rawBody.length > MAX_PAYLOAD_BYTES) {
      return logAndReturnError('read_body', 400, 'Invalid or oversized webhook payload.', {
        bodyLength: rawBody.length,
      })
    }

    // 4. Verify webhook signature ONLY when a Novac webhook secret is configured;
    // never crash if NOVAC_WEBHOOK_SECRET is unset (server-to-server verification still runs below).
    currentStep = 'verify_signature'
    if (novacWebhookSecret) {
      const signatureCheck = await verifyWebhookSignature(req, rawBody, novacWebhookSecret)
      if (!signatureCheck.valid) {
        return logAndReturnError(
          'verify_signature',
          401,
          'Unauthorized: invalid webhook signature.',
          {
            headerPresent: signatureCheck.headerPresent,
            headerName: signatureCheck.headerName,
            reason: signatureCheck.reason,
          },
        )
      }
    }

    // 5. Parse webhook payload safely & extract provider reference and event metadata
    currentStep = 'parse_payload'
    let parsedBody: unknown
    try {
      parsedBody = JSON.parse(rawBody)
    } catch (err) {
      return logAndReturnError('parse_payload', 400, 'Invalid JSON webhook payload.', {
        detail: sanitizeForLog(err),
      })
    }

    const payload = asRecord(parsedBody)
    if (!payload) {
      return logAndReturnError(
        'parse_payload',
        400,
        'Webhook payload must be a JSON object.',
      )
    }

    currentStep = 'extract_reference'
    const { providerReference, explicitEventId, eventType } = extractWebhookDetails(req, payload)

    if (!providerReference) {
      const dataRecord = asRecord(payload.data)
      return logAndReturnError(
        'extract_reference',
        400,
        'Missing transaction reference in webhook payload.',
        {
          payloadKeys: Object.keys(payload).slice(0, 20).join(','),
          dataKeys: dataRecord ? Object.keys(dataRecord).slice(0, 20).join(',') : '',
        },
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // 6. Fast-path duplicate check for explicit event IDs before calling external API
    currentStep = 'idempotency_fast_check'
    if (explicitEventId) {
      const { data: existingEvent, error: existingEventError } = await supabaseAdmin
        .from('payment_events')
        .select('provider_event_id')
        .eq('provider_event_id', explicitEventId)
        .maybeSingle()

      if (existingEventError) {
        return logAndReturnError(
          'idempotency_fast_check',
          500,
          'Unable to verify webhook idempotency.',
          {
            reference: providerReference,
            eventId: explicitEventId,
            dbCode: existingEventError.code ?? null,
            dbMessage: existingEventError.message ?? null,
          },
        )
      }

      if (existingEvent) {
        return jsonResponse({
          ok: true,
          duplicate: true,
          eventId: explicitEventId,
          reference: providerReference,
        })
      }
    }

    // 7. Look up authoritative local transaction by provider_reference
    currentStep = 'lookup_transaction'
    const { data: txRow, error: txLookupError } = await supabaseAdmin
      .from('transactions')
      .select(
        'id, user_id, package_id, quantity, amount_kobo, currency, status, provider, provider_reference, created_at, paid_at',
      )
      .eq('provider_reference', providerReference)
      .maybeSingle()

    if (txLookupError) {
      return logAndReturnError(
        'lookup_transaction',
        500,
        'Unable to look up transaction record.',
        {
          reference: providerReference,
          dbCode: txLookupError.code ?? null,
          dbMessage: txLookupError.message ?? null,
        },
      )
    }

    if (!txRow) {
      return logAndReturnError('lookup_transaction', 404, 'Unknown transaction reference.', {
        reference: providerReference,
      })
    }

    const tx = txRow as unknown as TransactionRow

    // 8. Always perform server-to-server verification against Novac using NOVAC_SECRET_KEY
    currentStep = 'verify_with_novac'
    const verified = await verifyTransactionWithNovac(tx.provider_reference, novacSecretKey)

    if (!verified.ok) {
      if (verified.transientError) {
        return logAndReturnError(
          'verify_with_novac',
          502,
          'Unable to verify payment with provider right now. Please retry.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            httpStatus: verified.httpStatus,
            gatewayMessage: verified.gatewayMessage,
          },
        )
      }
      return logAndReturnError(
        'verify_with_novac',
        404,
        'Transaction could not be verified with payment provider.',
        {
          transactionId: tx.id,
          reference: tx.provider_reference,
          httpStatus: verified.httpStatus,
          gatewayMessage: verified.gatewayMessage,
        },
      )
    }

    // 9. Validate verified reference, currency (NGN), and expected amount against local transaction
    currentStep = 'validate_verified_payment'
    if (verified.reference && verified.reference !== tx.provider_reference) {
      return logAndReturnError(
        'validate_verified_payment',
        422,
        'Verified transaction reference mismatch.',
        {
          transactionId: tx.id,
          expectedReference: tx.provider_reference,
          verifiedReference: verified.reference,
        },
      )
    }

    const expectedCurrency = (tx.currency?.trim() || 'NGN').toUpperCase()
    const expectedAmountKobo = Number(tx.amount_kobo)

    if (!Number.isInteger(expectedAmountKobo) || expectedAmountKobo <= 0) {
      return logAndReturnError(
        'validate_verified_payment',
        500,
        'Invalid transaction amount configuration.',
        {
          transactionId: tx.id,
          reference: tx.provider_reference,
        },
      )
    }

    if (verified.outcome === 'paid') {
      if (expectedCurrency !== 'NGN' || !verified.currency || verified.currency !== expectedCurrency) {
        return logAndReturnError(
          'validate_verified_payment',
          422,
          'Verified payment currency mismatch.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            expectedCurrency,
            verifiedCurrency: verified.currency,
          },
        )
      }
      if (verified.amountKobo === null || verified.amountKobo !== expectedAmountKobo) {
        return logAndReturnError(
          'validate_verified_payment',
          422,
          'Verified payment amount mismatch.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            expectedAmountKobo,
            verifiedAmountKobo: verified.amountKobo,
          },
        )
      }
    } else {
      if (verified.currency && verified.currency !== expectedCurrency) {
        return logAndReturnError(
          'validate_verified_payment',
          422,
          'Verified transaction currency mismatch.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            expectedCurrency,
            verifiedCurrency: verified.currency,
          },
        )
      }
      if (verified.amountKobo !== null && verified.amountKobo !== expectedAmountKobo) {
        return logAndReturnError(
          'validate_verified_payment',
          422,
          'Verified transaction amount mismatch.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            expectedAmountKobo,
            verifiedAmountKobo: verified.amountKobo,
          },
        )
      }
    }

    // 10. Handle non-terminal verification states before recording terminal deduplication
    currentStep = 'check_terminal_outcome'
    const claimedWebhookOutcome = normalizeGatewayStatus(eventType)
    if (verified.outcome === 'pending' || verified.outcome === 'unknown') {
      if (
        claimedWebhookOutcome === 'paid' ||
        claimedWebhookOutcome === 'failed' ||
        claimedWebhookOutcome === 'expired'
      ) {
        return logAndReturnError(
          'check_terminal_outcome',
          503,
          'Payment has not yet reached a terminal verified state at provider. Please retry.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            rawStatus: verified.rawStatus,
            verifiedOutcome: verified.outcome,
            claimedWebhookOutcome,
          },
        )
      }

      return jsonResponse({
        ok: true,
        status: tx.status,
        transactionId: tx.id,
        reference: tx.provider_reference,
        message: 'Webhook acknowledged; transaction has not reached a terminal state yet.',
      })
    }

    // 11. Compute/deduplicate idempotent provider_event_id (falling back to `${eventType}:${reference}`)
    currentStep = 'deduplicate_event'
    const effectiveEventType = `novac.${verified.outcome}`
    const providerEventId = resolveProviderEventId(
      explicitEventId,
      effectiveEventType,
      tx.provider_reference,
    )

    const { data: existingDedup, error: existingDedupError } = await supabaseAdmin
      .from('payment_events')
      .select('provider_event_id')
      .eq('provider_event_id', providerEventId)
      .maybeSingle()

    if (existingDedupError) {
      return logAndReturnError(
        'deduplicate_event',
        500,
        'Unable to verify event deduplication.',
        {
          transactionId: tx.id,
          reference: tx.provider_reference,
          eventId: providerEventId,
          dbCode: existingDedupError.code ?? null,
          dbMessage: existingDedupError.message ?? null,
        },
      )
    }

    if (existingDedup) {
      return jsonResponse({
        ok: true,
        duplicate: true,
        eventId: providerEventId,
        reference: tx.provider_reference,
      })
    }

    // Store only sanitized webhook/verification data — never store secrets or auth headers.
    const sanitizedEventPayload: Record<string, unknown> = {
      webhook: payload,
      verified: {
        outcome: verified.outcome,
        rawStatus: verified.rawStatus,
        reference: verified.reference ?? tx.provider_reference,
        amountKobo: verified.amountKobo,
        currency: verified.currency,
        gatewayCode: verified.gatewayCode,
        gatewayMessage: verified.gatewayMessage,
        verifiedAt: new Date().toISOString(),
      },
    }

    currentStep = 'record_payment_event'
    const eventInsert = await recordPaymentEvent(supabaseAdmin, {
      providerEventId,
      providerReference: tx.provider_reference,
      transactionId: tx.id,
      eventType: effectiveEventType,
      payload: sanitizedEventPayload,
    })

    if (eventInsert.status === 'duplicate') {
      return jsonResponse({
        ok: true,
        duplicate: true,
        eventId: providerEventId,
        reference: tx.provider_reference,
      })
    }

    if (eventInsert.status === 'error') {
      return logAndReturnError(
        'record_payment_event',
        500,
        'Unable to record payment event.',
        {
          transactionId: tx.id,
          reference: tx.provider_reference,
          eventId: providerEventId,
          dbCode: eventInsert.errorCode ?? null,
          dbMessage: eventInsert.errorMessage ?? null,
        },
      )
    }

    // 12. Protect already-finalized orders from duplicate fulfilment or status downgrade
    currentStep = 'guard_already_finalized'
    const expectedQuantity = Math.max(1, Math.min(10, Number(tx.quantity ?? 1) || 1))

    if (tx.status === 'paid' && verified.outcome !== 'refunded') {
      const existingPurchases = await loadPurchasesForTransaction(supabaseAdmin, tx.id)
      await markPaymentEventProcessed(supabaseAdmin, providerEventId)
      return jsonResponse({
        ok: true,
        alreadyFinalized: true,
        status: 'paid',
        transactionId: tx.id,
        purchaseId: existingPurchases[0]?.id ?? null,
        purchaseIds: existingPurchases.map((p) => p.id),
        quantity: expectedQuantity,
        reference: tx.provider_reference,
      })
    }

    if (tx.status === 'fulfilment_exception' && verified.outcome !== 'refunded') {
      await markPaymentEventProcessed(supabaseAdmin, providerEventId)
      return jsonResponse({
        ok: true,
        alreadyFinalized: true,
        status: 'fulfilment_exception',
        transactionId: tx.id,
        reference: tx.provider_reference,
      })
    }

    if (tx.status === 'refunded') {
      await markPaymentEventProcessed(supabaseAdmin, providerEventId)
      return jsonResponse({
        ok: true,
        alreadyFinalized: true,
        status: 'refunded',
        transactionId: tx.id,
        reference: tx.provider_reference,
      })
    }

    // 13. Handle verified payment outcome
    if (verified.outcome === 'paid') {
      currentStep = 'finalize_paid_order'
      const paidAt = verified.paidAt ?? new Date().toISOString()

      // Ensure no existing purchases already fulfilled this transaction
      const existingPurchases = await loadPurchasesForTransaction(supabaseAdmin, tx.id)
      const existingAssigned = existingPurchases.filter((p) => Boolean(p.voucher_id))
      if (existingAssigned.length >= expectedQuantity) {
        await markPaymentEventProcessed(supabaseAdmin, providerEventId)
        return jsonResponse({
          ok: true,
          alreadyFinalized: true,
          status: 'paid',
          transactionId: tx.id,
          purchaseId: existingAssigned[0].id,
          purchaseIds: existingAssigned.map((p) => p.id),
          quantity: expectedQuantity,
          reference: tx.provider_reference,
        })
      }

      let finalizeResult = await invokeFinalizePaidOrder(supabaseAdmin, tx, paidAt)
      let newlyReservedVoucherIds: string[] = []

      // If reservation expired before payment confirmation arrived, attempt one safe re-reservation
      // for the full quantity before marking `fulfilment_exception`.
      if (
        finalizeResult.error &&
        isStockOrReservationFailure(finalizeResult.error.message, tx.status)
      ) {
        currentStep = 're_reserve_voucher'
        const { data: reReserveData, error: reReserveError } = await invokeReserveVoucherForOrder(
          supabaseAdmin,
          tx.id,
          tx.package_id,
          RE_RESERVE_HOLD_MINUTES,
          expectedQuantity,
        )

        newlyReservedVoucherIds = extractReservedVoucherIds(reReserveData)

        if (reReserveError) {
          console.error('[payment-webhook] Re-reservation attempt failed:', {
            step: 're_reserve_voucher',
            transactionId: tx.id,
            quantity: expectedQuantity,
            reference: tx.provider_reference,
            dbCode: reReserveError.code ?? null,
            dbMessage: sanitizeForLog(reReserveError.message),
          })
        } else if (newlyReservedVoucherIds.length >= expectedQuantity) {
          currentStep = 'finalize_paid_order_retry'
          finalizeResult = await invokeFinalizePaidOrder(supabaseAdmin, tx, paidAt)
        }
      }

      if (finalizeResult.error) {
        if (newlyReservedVoucherIds.length > 0) {
          await releaseTransactionReservation(supabaseAdmin, tx.id)
        }

        if (isStockOrReservationFailure(finalizeResult.error.message, tx.status)) {
          currentStep = 'mark_fulfilment_exception'
          const marked = await markFulfilmentException(supabaseAdmin, tx.id, paidAt)
          if (!marked.ok) {
            await removePaymentEventOnTransientFailure(supabaseAdmin, providerEventId)
            return logAndReturnError(
              'mark_fulfilment_exception',
              500,
              'Unable to record fulfilment exception.',
              {
                transactionId: tx.id,
                reference: tx.provider_reference,
                dbCode: marked.errorCode ?? null,
                dbMessage: marked.errorMessage ?? null,
              },
            )
          }

          await markPaymentEventProcessed(supabaseAdmin, providerEventId)
          return jsonResponse({
            ok: true,
            status: 'fulfilment_exception',
            transactionId: tx.id,
            reference: tx.provider_reference,
            message:
              'Payment confirmed after reservation expiry, but no voucher stock could be assigned. Marked as fulfilment_exception.',
          })
        }

        // Unexpected DB/RPC failure: remove event record to allow provider retry
        await removePaymentEventOnTransientFailure(supabaseAdmin, providerEventId)
        return logAndReturnError('finalize_paid_order', 500, 'Unable to finalize paid order.', {
          transactionId: tx.id,
          reference: tx.provider_reference,
          dbCode: finalizeResult.error.code ?? null,
          dbMessage: finalizeResult.error.message ?? null,
        })
      }

      // Verify authoritative post-RPC state so we never treat an unassigned voucher as fulfilled
      currentStep = 'verify_post_finalize_state'
      const [{ data: updatedTx, error: updatedTxError }, purchases] = await Promise.all([
        supabaseAdmin.from('transactions').select('id, status').eq('id', tx.id).maybeSingle(),
        loadPurchasesForTransaction(supabaseAdmin, tx.id),
      ])

      if (updatedTxError) {
        console.error('[payment-webhook] Unable to read post-finalize transaction state:', {
          step: 'verify_post_finalize_state',
          transactionId: tx.id,
          reference: tx.provider_reference,
          dbCode: updatedTxError.code ?? null,
          dbMessage: sanitizeForLog(updatedTxError.message),
        })
      }

      const finalTxStatus = typeof updatedTx?.status === 'string' ? updatedTx.status : null
      const assignedPurchases = purchases.filter((p) => Boolean(p.voucher_id))

      if (finalTxStatus === 'fulfilment_exception') {
        if (newlyReservedVoucherIds.length > 0) {
          await releaseTransactionReservation(supabaseAdmin, tx.id)
        }
        await markPaymentEventProcessed(supabaseAdmin, providerEventId)
        return jsonResponse({
          ok: true,
          status: 'fulfilment_exception',
          transactionId: tx.id,
          reference: tx.provider_reference,
          message: 'Payment confirmed, but order requires manual voucher fulfilment.',
        })
      }

      if (finalTxStatus !== 'paid' || assignedPurchases.length < expectedQuantity) {
        if (newlyReservedVoucherIds.length > 0) {
          await releaseTransactionReservation(supabaseAdmin, tx.id)
        }
        currentStep = 'mark_fulfilment_exception_post_rpc'
        const marked = await markFulfilmentException(supabaseAdmin, tx.id, paidAt)
        if (!marked.ok) {
          await removePaymentEventOnTransientFailure(supabaseAdmin, providerEventId)
          return logAndReturnError(
            'mark_fulfilment_exception_post_rpc',
            500,
            'Unable to record fulfilment exception.',
            {
              transactionId: tx.id,
              reference: tx.provider_reference,
              finalTxStatus,
              expectedQuantity,
              assignedPurchasesCount: assignedPurchases.length,
              dbCode: marked.errorCode ?? null,
              dbMessage: marked.errorMessage ?? null,
            },
          )
        }

        await markPaymentEventProcessed(supabaseAdmin, providerEventId)
        return jsonResponse({
          ok: true,
          status: 'fulfilment_exception',
          transactionId: tx.id,
          reference: tx.provider_reference,
          message:
            'Payment confirmed without all assigned vouchers; marked as fulfilment_exception for review.',
        })
      }

      await markPaymentEventProcessed(supabaseAdmin, providerEventId)
      return jsonResponse({
        ok: true,
        status: 'paid',
        transactionId: tx.id,
        purchaseId: assignedPurchases[0].id,
        purchaseIds: assignedPurchases.map((p) => p.id),
        quantity: expectedQuantity,
        reference: tx.provider_reference,
      })
    }

    if (verified.outcome === 'failed' || verified.outcome === 'expired') {
      currentStep = 'handle_failed_or_expired'
      const nextStatus = verified.outcome

      // Release reserved voucher back to available stock and sweep any expired reservations.
      await releaseTransactionReservation(supabaseAdmin, tx.id)

      // Guard against overwriting paid/refunded/exception orders on out-of-order deliveries.
      const { error: updateError } = await supabaseAdmin
        .from('transactions')
        .update({ status: nextStatus })
        .eq('id', tx.id)
        .in('status', ['pending', 'processing'])

      if (updateError) {
        await removePaymentEventOnTransientFailure(supabaseAdmin, providerEventId)
        return logAndReturnError(
          'handle_failed_or_expired',
          500,
          'Unable to update transaction status.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            nextStatus,
            dbCode: updateError.code ?? null,
            dbMessage: updateError.message ?? null,
          },
        )
      }

      await markPaymentEventProcessed(supabaseAdmin, providerEventId)
      return jsonResponse({
        ok: true,
        status: nextStatus,
        transactionId: tx.id,
        reference: tx.provider_reference,
      })
    }

    if (verified.outcome === 'refunded') {
      currentStep = 'handle_refunded'
      const { error: refundError } = await supabaseAdmin
        .from('transactions')
        .update({ status: 'refunded' })
        .eq('id', tx.id)
        .in('status', ['paid', 'fulfilment_exception'])

      if (refundError) {
        await removePaymentEventOnTransientFailure(supabaseAdmin, providerEventId)
        return logAndReturnError(
          'handle_refunded',
          500,
          'Unable to update refunded transaction status.',
          {
            transactionId: tx.id,
            reference: tx.provider_reference,
            dbCode: refundError.code ?? null,
            dbMessage: refundError.message ?? null,
          },
        )
      }

      await markPaymentEventProcessed(supabaseAdmin, providerEventId)
      return jsonResponse({
        ok: true,
        status: 'refunded',
        transactionId: tx.id,
        reference: tx.provider_reference,
      })
    }

    // Fallback safeguard for any unhandled verified state
    currentStep = 'acknowledge_unhandled'
    await markPaymentEventProcessed(supabaseAdmin, providerEventId)
    return jsonResponse({
      ok: true,
      status: tx.status,
      transactionId: tx.id,
      reference: tx.provider_reference,
      message: 'Webhook acknowledged.',
    })
  } catch (err) {
    return logAndReturnError(
      `unhandled:${currentStep}`,
      500,
      'Internal webhook processing error.',
      {
        detail: sanitizeForLog(err),
      },
    )
  }
})
