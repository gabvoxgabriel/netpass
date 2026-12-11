import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MAX_ROWS_PER_UPLOAD = 5000
const DB_CHUNK_SIZE = 200

type AllowedAdminRole = 'admin' | 'owner'

interface IncomingVoucherRow {
  packageId?: unknown
  package_id?: unknown
  username?: unknown
  code?: unknown
  password?: unknown
  batchRef?: unknown
  batch_ref?: unknown
}

interface ValidatedVoucherRow {
  index: number
  package_id: string
  code: string
  password: string
  batch_ref: string
}

interface RejectedVoucherRow {
  index: number
  reason: string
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

function generateDefaultBatchRef(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const randomPart = Math.floor(100 + Math.random() * 900)
  return `BATCH-${datePart}-${randomPart}`
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('Authorization') ?? req.headers.get('authorization')
  if (!authHeader) return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  const token = match?.[1]?.trim()
  return token && token.length > 0 ? token : null
}

function pickAdminRole(rows: Array<{ role?: unknown }>): AllowedAdminRole | null {
  const normalized = rows
    .map((r) => (typeof r.role === 'string' ? r.role.trim().toLowerCase() : ''))
    .filter(Boolean)

  if (normalized.includes('owner')) return 'owner'
  if (normalized.includes('admin')) return 'admin'
  return null
}

function extractIncomingRows(payload: unknown): {
  rows: IncomingVoucherRow[]
  topLevelBatchRef: string | null
  sourceFilename: string | null
} | null {
  if (Array.isArray(payload)) {
    return {
      rows: payload as IncomingVoucherRow[],
      topLevelBatchRef: null,
      sourceFilename: null,
    }
  }

  if (!payload || typeof payload !== 'object') {
    return null
  }

  const record = payload as Record<string, unknown>
  const topLevelBatchRef =
    typeof record.batchRef === 'string' && record.batchRef.trim()
      ? record.batchRef.trim()
      : typeof record.batch_ref === 'string' && record.batch_ref.trim()
        ? record.batch_ref.trim()
        : null
  const sourceFilename =
    typeof record.sourceFilename === 'string' && record.sourceFilename.trim()
      ? record.sourceFilename.trim().slice(0, 160)
      : typeof record.source_filename === 'string' && record.source_filename.trim()
        ? record.source_filename.trim().slice(0, 160)
        : null

  if (Array.isArray(record.rows)) {
    return {
      rows: record.rows as IncomingVoucherRow[],
      topLevelBatchRef,
      sourceFilename,
    }
  }

  if (Array.isArray(record.vouchers)) {
    return {
      rows: record.vouchers as IncomingVoucherRow[],
      topLevelBatchRef,
      sourceFilename,
    }
  }

  // Support single-voucher object payload directly
  if (
    'username' in record ||
    'code' in record ||
    'packageId' in record ||
    'package_id' in record
  ) {
    return {
      rows: [record as IncomingVoucherRow],
      topLevelBatchRef,
      sourceFilename,
    }
  }

  return null
}

async function recordAuditLog(
  supabaseAdmin: ReturnType<typeof createClient>,
  actorId: string,
  batchRef: string,
  metadata: Record<string, unknown>,
): Promise<void> {
  // Never log raw voucher usernames/codes or passwords in audit_logs.
  const primaryPayload = {
    actor_id: actorId,
    action: 'admin_upload_vouchers',
    entity_type: 'vouchers',
    entity_id: batchRef,
    metadata,
  }

  const { error } = await supabaseAdmin.from('audit_logs').insert(primaryPayload)
  if (!error) return

  // Graceful fallback if audit_logs schema uses `details` or minimal columns.
  if (error.code === '42703') {
    const fallbackAttempts: Array<Record<string, unknown>> = [
      {
        actor_id: actorId,
        action: 'admin_upload_vouchers',
        entity_type: 'vouchers',
        entity_id: batchRef,
        details: metadata,
      },
      {
        actor_id: actorId,
        action: 'admin_upload_vouchers',
        metadata,
      },
      {
        user_id: actorId,
        action: 'admin_upload_vouchers',
        metadata,
      },
    ]

    for (const attempt of fallbackAttempts) {
      const { error: fallbackError } = await supabaseAdmin.from('audit_logs').insert(attempt)
      if (!fallbackError) return
    }
  }

  console.warn('[admin-upload-vouchers] Failed to write audit_logs entry:', error.code ?? 'unknown')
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
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment is not configured.' }, 500)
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

  // 3. Enforce authoritative admin/owner role in public.user_roles
  const { data: roleRows, error: roleError } = await supabaseAdmin
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)

  if (roleError) {
    return jsonResponse({ error: 'Unable to verify administrator permissions.' }, 500)
  }

  const callerRole = pickAdminRole((roleRows ?? []) as Array<{ role?: unknown }>)
  if (!callerRole) {
    return jsonResponse({ error: 'Forbidden: administrator or owner role required.' }, 403)
  }

  // 4. Parse & validate request body
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400)
  }

  const parsed = extractIncomingRows(body)
  if (!parsed || parsed.rows.length === 0) {
    return jsonResponse({ error: 'Provide at least one voucher entry to upload.' }, 400)
  }

  if (parsed.rows.length > MAX_ROWS_PER_UPLOAD) {
    return jsonResponse(
      { error: `Maximum ${MAX_ROWS_PER_UPLOAD} voucher rows allowed per upload.` },
      400,
    )
  }

  // 5. Load authoritative package IDs from public.packages
  const { data: packageRows, error: packagesError } = await supabaseAdmin
    .from('packages')
    .select('id')

  if (packagesError) {
    return jsonResponse({ error: 'Unable to validate package IDs against catalog.' }, 500)
  }

  const validPackageIds = new Set(
    (packageRows ?? []).map((p) => String((p as { id: unknown }).id)),
  )

  const defaultBatchRef = parsed.topLevelBatchRef ?? generateDefaultBatchRef()
  const rejectedRows: RejectedVoucherRow[] = []
  const batchSeenCodes = new Set<string>()
  const candidates: ValidatedVoucherRow[] = []
  let duplicateCount = 0

  for (let i = 0; i < parsed.rows.length; i += 1) {
    const raw = parsed.rows[i]
    if (!raw || typeof raw !== 'object') {
      rejectedRows.push({ index: i, reason: 'Row must be a JSON object.' })
      continue
    }

    const rawPackageId = raw.packageId ?? raw.package_id
    const rawUsername = raw.username ?? raw.code
    const rawPassword = raw.password
    const rawBatchRef = raw.batchRef ?? raw.batch_ref

    const packageId = typeof rawPackageId === 'string' ? rawPackageId.trim() : ''
    const username = typeof rawUsername === 'string' ? rawUsername.trim() : ''
    const password = typeof rawPassword === 'string' ? rawPassword.trim() : ''
    const batchRef =
      typeof rawBatchRef === 'string' && rawBatchRef.trim()
        ? rawBatchRef.trim().slice(0, 80)
        : defaultBatchRef

    if (!packageId) {
      rejectedRows.push({ index: i, reason: 'Missing packageId.' })
      continue
    }

    if (!validPackageIds.has(packageId)) {
      rejectedRows.push({ index: i, reason: `Unknown packageId "${packageId}".` })
      continue
    }

    if (!username) {
      rejectedRows.push({ index: i, reason: 'Voucher username cannot be blank.' })
      continue
    }

    if (/\s/.test(username)) {
      rejectedRows.push({ index: i, reason: 'Voucher username cannot contain spaces.' })
      continue
    }

    if (!password) {
      rejectedRows.push({ index: i, reason: 'Voucher password cannot be blank.' })
      continue
    }

    const normalizedCode = username.toLowerCase()
    if (batchSeenCodes.has(normalizedCode)) {
      duplicateCount += 1
      continue
    }

    batchSeenCodes.add(normalizedCode)
    candidates.push({
      index: i,
      package_id: packageId,
      code: username,
      password,
      batch_ref: batchRef,
    })
  }

  // 6. Deduplicate against existing rows in public.vouchers
  const existingCodes = new Set<string>()
  for (let i = 0; i < candidates.length; i += DB_CHUNK_SIZE) {
    const chunkCodes = candidates.slice(i, i + DB_CHUNK_SIZE).map((row) => row.code)
    const { data: existingRows, error: lookupError } = await supabaseAdmin
      .from('vouchers')
      .select('code')
      .in('code', chunkCodes)

    if (lookupError) {
      return jsonResponse({ error: 'Unable to check existing voucher stock for duplicates.' }, 500)
    }

    for (const existing of existingRows ?? []) {
      const code = (existing as { code?: unknown }).code
      if (typeof code === 'string' && code.trim()) {
        existingCodes.add(code.trim().toLowerCase())
      }
    }
  }

  const rowsToInsert: ValidatedVoucherRow[] = []
  for (const row of candidates) {
    if (existingCodes.has(row.code.toLowerCase())) {
      duplicateCount += 1
    } else {
      rowsToInsert.push(row)
    }
  }

  // 7. Insert valid new rows with status = 'available'
  let insertedCount = 0
  const touchedPackageIds = new Set<string>()
  const effectiveBatchRef = rowsToInsert[0]?.batch_ref ?? defaultBatchRef

  for (let i = 0; i < rowsToInsert.length; i += DB_CHUNK_SIZE) {
    const chunk = rowsToInsert.slice(i, i + DB_CHUNK_SIZE)
    const dbRows = chunk.map((row) => ({
      package_id: row.package_id,
      code: row.code,
      password: row.password,
      batch_ref: row.batch_ref,
      status: 'available',
    }))

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('vouchers')
      .insert(dbRows)
      .select('id')

    if (!insertError) {
      insertedCount += inserted?.length ?? dbRows.length
      for (const row of chunk) {
        touchedPackageIds.add(row.package_id)
      }
      continue
    }

    // Handle concurrent unique constraint collision on vouchers.code safely row-by-row
    if (insertError.code === '23505') {
      for (const row of chunk) {
        const { error: singleError } = await supabaseAdmin.from('vouchers').insert({
          package_id: row.package_id,
          code: row.code,
          password: row.password,
          batch_ref: row.batch_ref,
          status: 'available',
        })
        if (!singleError) {
          insertedCount += 1
          touchedPackageIds.add(row.package_id)
        } else if (singleError.code === '23505') {
          duplicateCount += 1
        } else {
          rejectedRows.push({
            index: row.index,
            reason: 'Database rejected this voucher row during insert.',
          })
        }
      }
      continue
    }

    return jsonResponse({ error: 'Unable to insert voucher records into inventory.' }, 500)
  }

  // 8. Record a safe audit log entry (never logging raw voucher codes or passwords)
  await recordAuditLog(supabaseAdmin, user.id, effectiveBatchRef, {
    actor_role: callerRole,
    batch_ref: effectiveBatchRef,
    source_filename: parsed.sourceFilename,
    package_ids: Array.from(touchedPackageIds),
    submitted_count: parsed.rows.length,
    inserted_count: insertedCount,
    duplicate_count: duplicateCount,
    rejected_count: rejectedRows.length,
  })

  // 9. Return clean JSON summary (compatible with both new and existing frontend callers)
  return jsonResponse({
    insertedCount,
    duplicateCount,
    skippedDuplicatesCount: duplicateCount,
    rejectedRows,
    batchRef: effectiveBatchRef,
  })
})
