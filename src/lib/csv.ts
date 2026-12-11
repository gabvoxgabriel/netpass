import type { AdminVoucherUploadRow, VoucherPackage } from '@/types'

export interface ParsedVoucherCsvRow {
  rowNumber: number
  rawUsername: string
  hasPassword: boolean
  rawPackage: string
  rawBatchRef: string
  matchedPackage: VoucherPackage | null
  errors: string[]
  isDuplicate: boolean
  isValid: boolean
}

export interface VoucherCsvPreview {
  rows: ParsedVoucherCsvRow[]
  validRows: AdminVoucherUploadRow[]
  invalidCount: number
  duplicateCount: number
  headerError?: string
}

function splitCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

/**
 * Parses and validates an admin voucher CSV on the client before submission.
 * Expected headers (case-insensitive):
 *   username (or code), password, package (or package_id), batch_ref (optional)
 *
 * NOTE: Client-side validation is a UX pre-check only. The backend `admin-upload-vouchers`
 * endpoint remains authoritative for uniqueness and stock insertion.
 */
export function parseAndValidateVoucherCsv(
  csvText: string,
  packages: VoucherPackage[],
  defaultPackageId?: string,
): VoucherCsvPreview {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  if (lines.length === 0) {
    return {
      rows: [],
      validRows: [],
      invalidCount: 0,
      duplicateCount: 0,
      headerError: 'The CSV file is empty.',
    }
  }

  const headerCells = splitCsvLine(lines[0]).map((cell) =>
    cell.toLowerCase().replace(/\s+/g, '_'),
  )

  const usernameIdx = headerCells.findIndex(
    (h) => h === 'username' || h === 'voucher_username' || h === 'code' || h === 'voucher_code',
  )
  const passwordIdx = headerCells.findIndex(
    (h) => h === 'password' || h === 'voucher_password',
  )
  const pkgIdx = headerCells.findIndex(
    (h) => h === 'package' || h === 'package_id' || h === 'package_slug',
  )
  const batchIdx = headerCells.findIndex((h) => h === 'batch_ref' || h === 'batch')

  if (usernameIdx === -1) {
    return {
      rows: [],
      validRows: [],
      invalidCount: 0,
      duplicateCount: 0,
      headerError:
        'Missing required "username" (or "code") column header in row 1. Example: username,password,package,batch_ref',
    }
  }

  if (passwordIdx === -1) {
    return {
      rows: [],
      validRows: [],
      invalidCount: 0,
      duplicateCount: 0,
      headerError:
        'Missing required "password" column header in row 1. Example: username,password,package,batch_ref',
    }
  }

  if (pkgIdx === -1 && !defaultPackageId) {
    return {
      rows: [],
      validRows: [],
      invalidCount: 0,
      duplicateCount: 0,
      headerError:
        'Missing "package" column header and no fallback package selected. Add a "package" column or pick a target package above.',
    }
  }

  const packageByLookup = new Map<string, VoucherPackage>()
  for (const pkg of packages) {
    packageByLookup.set(pkg.id.toLowerCase(), pkg)
    packageByLookup.set(pkg.name.toLowerCase(), pkg)
  }

  const seenUsernames = new Set<string>()
  const rows: ParsedVoucherCsvRow[] = []
  const validRows: AdminVoucherUploadRow[] = []
  let invalidCount = 0
  let duplicateCount = 0

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i])
    const rawUsername = (cells[usernameIdx] ?? '').trim()
    const rawPassword = (cells[passwordIdx] ?? '').trim()
    const rawPackage =
      pkgIdx >= 0 && cells[pkgIdx]?.trim()
        ? cells[pkgIdx].trim()
        : (defaultPackageId ?? '')
    const rawBatchRef = batchIdx >= 0 ? (cells[batchIdx] ?? '').trim() : ''

    const errors: string[] = []
    if (!rawUsername) {
      errors.push('Voucher username is required.')
    } else if (/\s/.test(rawUsername)) {
      errors.push('Voucher username cannot contain spaces.')
    }
    if (!rawPassword) {
      errors.push('Voucher password is required.')
    }

    const matchedPackage = rawPackage
      ? (packageByLookup.get(rawPackage.toLowerCase()) ?? null)
      : null
    if (!matchedPackage) {
      errors.push(`Unknown package "${rawPackage || '(blank)'}".`)
    }

    const normalizedUsername = rawUsername.toLowerCase()
    const isDuplicate = Boolean(normalizedUsername && seenUsernames.has(normalizedUsername))
    if (isDuplicate) {
      duplicateCount += 1
      errors.push('Duplicate voucher username within this CSV upload.')
    }

    const isValid = errors.length === 0 && matchedPackage !== null
    if (!isValid) {
      invalidCount += 1
    } else {
      seenUsernames.add(normalizedUsername)
      validRows.push({
        username: rawUsername,
        password: rawPassword,
        packageId: matchedPackage.id,
        batchRef: rawBatchRef || undefined,
      })
    }

    rows.push({
      rowNumber: i + 1,
      rawUsername,
      hasPassword: Boolean(rawPassword),
      rawPackage,
      rawBatchRef,
      matchedPackage,
      errors,
      isDuplicate,
      isValid,
    })
  }

  return {
    rows,
    validRows,
    invalidCount,
    duplicateCount,
  }
}
