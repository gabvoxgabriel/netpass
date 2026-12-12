import { env } from '@/lib/env'
import { maskVoucherCode } from '@/lib/format'
import { getSupabaseClient } from '@/lib/supabase'
import { slugifyPackageName } from '@/lib/utils'
import { mockStore } from '@/mocks/store'
import { mapPackageRow } from './packages.service'
import {
  isAdminRole,
  type AdminCreatePackageRequest,
  type AdminOverviewMetrics,
  type AdminReportFilter,
  type AdminReportSummary,
  type AdminStudentAccount,
  type AdminTransactionFilter,
  type AdminTransactionRecord,
  type AdminUpdatePackageRequest,
  type AdminUploadVouchersRequest,
  type AdminUploadVouchersResponse,
  type AdminVoucherFilter,
  type AdminVoucherStockItem,
  type OperationalSettings,
  type PackageStockSummary,
  type VoucherPackage,
  type VoucherStockStatus,
} from '@/types'

function formatSupabaseError(
  error: { message?: string; details?: string | null; code?: string | null } | null | undefined,
  fallback: string,
): string {
  if (!error) return fallback
  const message = error.message?.trim()
  const details = error.details?.trim()
  if (message && details && details !== message) {
    return `${message} (${details})`
  }
  return message || fallback
}

function assertMockAdminAccess(): void {
  const role = mockStore.session?.user.role
  if (!isAdminRole(role)) {
    throw new Error('Forbidden: administrator or owner role required.')
  }
}

function assertOnline(): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('An active internet connection is required for administrator operations.')
  }
}

export const adminService = {
  async getOverview(): Promise<AdminOverviewMetrics> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()

      const paidOrders = mockStore.adminTransactions.filter((t) => t.status === 'paid')
      const totalRevenueKobo = paidOrders.reduce((acc, t) => acc + t.amountKobo, 0)
      const pendingOrExceptionCount = mockStore.adminTransactions.filter(
        (t) =>
          t.status === 'pending' ||
          t.status === 'processing' ||
          t.status === 'fulfilment_exception',
      ).length

      const stockByPackage: PackageStockSummary[] = mockStore.packages.map((pkg) => {
        const items = mockStore.adminVouchers.filter((v) => v.packageId === pkg.id)
        return {
          packageId: pkg.id,
          packageName: pkg.name,
          availableCount: items.filter((v) => v.status === 'available').length,
          reservedCount: items.filter((v) => v.status === 'reserved').length,
          soldCount: items.filter((v) => v.status === 'sold').length,
          disabledCount: items.filter((v) => v.status === 'disabled').length,
        }
      })

      return {
        totalRevenueKobo,
        paidOrdersCount: paidOrders.length,
        pendingOrExceptionCount,
        activePackagesCount: mockStore.packages.filter((p) => p.isActive).length,
        availableVouchersCount: mockStore.adminVouchers.filter((v) => v.status === 'available')
          .length,
        stockByPackage,
        recentTransactions: mockStore.adminTransactions.slice(0, 6).map((t) => ({ ...t })),
      }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Invoke `admin-overview` Edge Function or admin-only RPC enforcing
    // server-side `admin`/`owner` role check.
    const { data, error } = await supabase.functions.invoke<AdminOverviewMetrics>('admin-overview')
    if (error || !data) {
      throw new Error(error?.message || 'Unable to load admin overview metrics.')
    }
    return data
  },

  async listAllPackages(): Promise<VoucherPackage[]> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      return [...mockStore.packages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    const { data, error } = await supabase
      .from('packages')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) {
      throw new Error(formatSupabaseError(error, 'Unable to load packages.'))
    }

    return (data ?? []).map((row) => mapPackageRow(row as Record<string, unknown>))
  },

  async createPackage(payload: AdminCreatePackageRequest): Promise<VoucherPackage> {
    assertOnline()

    const name = payload.name.trim()
    const id = payload.id?.trim()
      ? slugifyPackageName(payload.id)
      : slugifyPackageName(name)
    const data_allowance = payload.dataAllowanceLabel.trim() || 'Straight Access'
    const validity = payload.validityLabel.trim()
    const description = payload.description.trim()
    const price_kobo = Math.round(payload.priceKobo)
    const is_active = Boolean(payload.isActive)

    if (!id) {
      throw new Error('Unable to generate a valid package ID slug from the package name.')
    }
    if (!Number.isInteger(price_kobo) || price_kobo <= 0) {
      throw new Error('Package price must be greater than ₦0.')
    }

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      if (mockStore.packages.some((p) => p.id === id)) {
        throw new Error(`A package with ID "${id}" already exists.`)
      }
      const created: VoucherPackage = {
        id,
        name,
        dataAllowanceLabel: data_allowance,
        validityLabel: validity,
        description,
        priceKobo: price_kobo,
        isActive: is_active,
        createdAt: new Date().toISOString(),
      }
      mockStore.packages.push(created)
      return { ...created }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    const { data, error } = await supabase
      .from('packages')
      .insert({
        id,
        name,
        data_allowance,
        validity,
        price_kobo,
        is_active,
        description,
      })
      .select()
      .single()

    if (error) {
      throw new Error(formatSupabaseError(error, 'Unable to create package.'))
    }
    if (!data) {
      throw new Error('Package creation did not return a saved row.')
    }

    return mapPackageRow(data as Record<string, unknown>)
  },

  async updatePackage(payload: AdminUpdatePackageRequest): Promise<VoucherPackage> {
    assertOnline()

    const id = payload.id.trim()
    const name = payload.name.trim()
    const data_allowance = payload.dataAllowanceLabel.trim() || 'Straight Access'
    const validity = payload.validityLabel.trim()
    const description = payload.description.trim()
    const price_kobo = Math.round(payload.priceKobo)
    const is_active = Boolean(payload.isActive)

    if (!id) {
      throw new Error('Package ID is required to update a package.')
    }
    if (!Number.isInteger(price_kobo) || price_kobo <= 0) {
      throw new Error('Package price must be greater than ₦0.')
    }

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      const idx = mockStore.packages.findIndex((p) => p.id === id)
      if (idx === -1) {
        throw new Error(`Package "${id}" not found.`)
      }
      const updated: VoucherPackage = {
        ...mockStore.packages[idx],
        name,
        dataAllowanceLabel: data_allowance,
        validityLabel: validity,
        description,
        priceKobo: price_kobo,
        isActive: is_active,
      }
      mockStore.packages[idx] = updated
      return { ...updated }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    const { data, error } = await supabase
      .from('packages')
      .update({
        name,
        data_allowance,
        validity,
        price_kobo,
        is_active,
        description,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      throw new Error(formatSupabaseError(error, 'Unable to update package.'))
    }
    if (!data) {
      throw new Error('Package update did not return a saved row.')
    }

    return mapPackageRow(data as Record<string, unknown>)
  },

  async togglePackageStatus(packageId: string, isActive: boolean): Promise<VoucherPackage> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      const pkg = mockStore.packages.find((p) => p.id === packageId)
      if (!pkg) throw new Error('Package not found.')
      pkg.isActive = isActive
      return { ...pkg }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    const { data, error } = await supabase
      .from('packages')
      .update({ is_active: isActive })
      .eq('id', packageId)
      .select()

    if (error) {
      throw new Error(formatSupabaseError(error, 'Unable to update package status.'))
    }

    if (!data || data.length === 0) {
      throw new Error(
        'No package row was updated. Check your administrator permissions or verify this package exists.',
      )
    }

    return mapPackageRow(data[0] as Record<string, unknown>)
  },

  async listVoucherStock(filter: AdminVoucherFilter = {}): Promise<AdminVoucherStockItem[]> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      return mockStore.adminVouchers
        .filter((item) => {
          if (filter.packageId && filter.packageId !== 'all' && item.packageId !== filter.packageId) {
            return false
          }
          if (filter.status && filter.status !== 'all' && item.status !== filter.status) {
            return false
          }
          if (filter.search?.trim()) {
            const q = filter.search.trim().toLowerCase()
            const hay = `${item.maskedCode} ${item.batchRef} ${item.packageName} ${item.assignedPurchaseRef ?? ''}`.toLowerCase()
            if (!hay.includes(q)) return false
          }
          return true
        })
        .map((item) => ({ ...item }))
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Query admin-only masked voucher stock view (never expose plaintext
    // unused voucher codes to the browser unnecessarily).
    const { data, error } = await supabase.functions.invoke<AdminVoucherStockItem[]>(
      'admin-list-vouchers',
      { body: filter },
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to load voucher inventory.')
    }
    return data
  },

  async uploadVouchers(
    payload: AdminUploadVouchersRequest,
  ): Promise<AdminUploadVouchersResponse> {
    assertOnline()

    if (payload.rows.length === 0) {
      throw new Error('No valid voucher rows to upload.')
    }

    const seenUsernames = new Set<string>()
    let duplicateRowsCount = 0
    const uniqueRows: AdminUploadVouchersRequest['rows'] = []
    for (const row of payload.rows) {
      const username = row.username.trim()
      const password = row.password.trim()
      if (!username || !password) {
        throw new Error('Every voucher must include a username and password.')
      }

      const normalizedUsername = username.toLowerCase()
      if (seenUsernames.has(normalizedUsername)) {
        duplicateRowsCount += 1
        continue
      }

      seenUsernames.add(normalizedUsername)
      uniqueRows.push({ ...row, username, password })
    }

    const generatedBatchRef =
      payload.rows[0]?.batchRef?.trim() ||
      `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`

    if (uniqueRows.length === 0) {
      return {
        insertedCount: 0,
        duplicateCount: duplicateRowsCount,
        skippedDuplicatesCount: duplicateRowsCount,
        rejectedRows: [],
        batchRef: generatedBatchRef,
      }
    }

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      const uploader = mockStore.session?.user.fullName ?? 'Admin'
      const batchRef = generatedBatchRef

      let insertedCount = 0
      let skippedDuplicatesCount = duplicateRowsCount
      const existingMasks = new Set(
        mockStore.adminVouchers.map((v) => `${v.packageId}:${v.maskedCode.toLowerCase()}`),
      )

      for (const row of uniqueRows) {
        const pkg = mockStore.packages.find((p) => p.id === row.packageId)
        if (!pkg) continue
        const masked = maskVoucherCode(row.username)
        const maskKey = `${pkg.id}:${masked.toLowerCase()}`
        if (existingMasks.has(maskKey)) {
          skippedDuplicatesCount += 1
          continue
        }
        existingMasks.add(maskKey)
        mockStore.adminVouchers.unshift({
          id: `vch_${Date.now()}_${insertedCount}`,
          packageId: pkg.id,
          packageName: pkg.name,
          maskedCode: masked,
          batchRef: row.batchRef?.trim() || batchRef,
          status: 'available',
          uploadedBy: uploader,
          createdAt: new Date().toISOString(),
          assignedPurchaseRef: null,
        })
        insertedCount += 1
      }

      return {
        insertedCount,
        duplicateCount: skippedDuplicatesCount,
        skippedDuplicatesCount,
        rejectedRows: [],
        batchRef,
      }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // Invoke Supabase Edge Function `admin-upload-vouchers`.
    // Server validates `admin`/`owner` role, deduplicates usernames (`code`) server-side,
    // and stores both `code` (username) and `password` in `public.vouchers`.
    const { data, error } = await supabase.functions.invoke<AdminUploadVouchersResponse>(
      'admin-upload-vouchers',
      {
        body: {
          ...payload,
          rows: uniqueRows.map((row) => ({
            username: row.username,
            code: row.username,
            password: row.password,
            packageId: row.packageId,
            package_id: row.packageId,
            batchRef: row.batchRef,
            batch_ref: row.batchRef,
          })),
        },
      },
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to upload vouchers.')
    }
    const serverDuplicates = data.skippedDuplicatesCount ?? data.duplicateCount ?? 0
    const totalDuplicates = serverDuplicates + duplicateRowsCount
    return {
      ...data,
      duplicateCount: totalDuplicates,
      skippedDuplicatesCount: totalDuplicates,
      rejectedRows: data.rejectedRows ?? [],
      batchRef: data.batchRef || generatedBatchRef,
    }
  },

  async updateVoucherStatus(
    voucherId: string,
    nextStatus: Extract<VoucherStockStatus, 'available' | 'disabled'>,
  ): Promise<AdminVoucherStockItem> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      const item = mockStore.adminVouchers.find((v) => v.id === voucherId)
      if (!item) throw new Error('Voucher inventory item not found.')
      if (item.status === 'sold' || item.status === 'reserved') {
        throw new Error('Reserved or sold vouchers cannot be manually toggled.')
      }
      item.status = nextStatus
      return { ...item }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Invoke `admin-update-voucher-status` Edge Function.
    const { data, error } = await supabase.functions.invoke<AdminVoucherStockItem>(
      'admin-update-voucher-status',
      { body: { voucherId, status: nextStatus } },
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to update voucher status.')
    }
    return data
  },

  async listTransactions(filter: AdminTransactionFilter = {}): Promise<AdminTransactionRecord[]> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      return mockStore.adminTransactions
        .filter((tx) => {
          if (filter.status && filter.status !== 'all' && tx.status !== filter.status) {
            return false
          }
          if (filter.search?.trim()) {
            const q = filter.search.trim().toLowerCase()
            const hay = `${tx.reference} ${tx.studentName} ${tx.studentEmail} ${tx.packageName}`.toLowerCase()
            if (!hay.includes(q)) return false
          }
          return true
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((tx) => ({ ...tx }))
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Query admin transactions view/Edge Function with server-side role verification.
    const { data, error } = await supabase.functions.invoke<AdminTransactionRecord[]>(
      'admin-list-transactions',
      { body: filter },
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to load transactions.')
    }
    return data
  },

  async listStudents(search = ''): Promise<AdminStudentAccount[]> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      const q = search.trim().toLowerCase()
      return mockStore.adminStudents
        .filter((student) => {
          if (!q) return true
          return `${student.fullName} ${student.email} ${student.matricNumber ?? ''}`
            .toLowerCase()
            .includes(q)
        })
        .map((s) => ({ ...s }))
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Query admin student accounts aggregate view via RLS/Edge Function.
    const { data, error } = await supabase.functions.invoke<AdminStudentAccount[]>(
      'admin-list-students',
      { body: { search } },
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to load student accounts.')
    }
    return data
  },

  async getReportSummary(filter: AdminReportFilter): Promise<AdminReportSummary> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      const fromTime = filter.dateFrom ? new Date(`${filter.dateFrom}T00:00:00.000Z`).getTime() : 0
      const toTime = filter.dateTo
        ? new Date(`${filter.dateTo}T23:59:59.999Z`).getTime()
        : Number.MAX_SAFE_INTEGER

      const scoped = mockStore.adminTransactions.filter((t) => {
        const ts = new Date(t.createdAt).getTime()
        return ts >= fromTime && ts <= toTime
      })

      const paid = scoped.filter((t) => t.status === 'paid')
      const failedOrExpired = scoped.filter(
        (t) => t.status === 'failed' || t.status === 'expired',
      )
      const exceptions = scoped.filter((t) => t.status === 'fulfilment_exception')

      const byPackage = mockStore.packages.map((pkg) => {
        const pkgPaid = paid.filter((t) => t.packageId === pkg.id)
        const availableStock = mockStore.adminVouchers.filter(
          (v) => v.packageId === pkg.id && v.status === 'available',
        ).length
        return {
          packageId: pkg.id,
          packageName: pkg.name,
          unitsSold: pkgPaid.length,
          revenueKobo: pkgPaid.reduce((sum, t) => sum + t.amountKobo, 0),
          availableStock,
        }
      })

      return {
        dateFrom: filter.dateFrom,
        dateTo: filter.dateTo,
        grossSalesKobo: paid.reduce((sum, t) => sum + t.amountKobo, 0),
        completedOrders: paid.length,
        failedOrExpiredOrders: failedOrExpired.length,
        exceptionsCount: exceptions.length,
        byPackage,
      }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Invoke `admin-reports` RPC/Edge Function with `dateFrom` / `dateTo`.
    const { data, error } = await supabase.functions.invoke<AdminReportSummary>('admin-reports', {
      body: filter,
    })
    if (error || !data) {
      throw new Error(error?.message || 'Unable to generate report summary.')
    }
    return data
  },

  async getOperationalSettings(): Promise<OperationalSettings> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      return { ...mockStore.settings }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Fetch restricted operational settings row protected by admin RLS.
    const { data, error } = await supabase.functions.invoke<OperationalSettings>(
      'admin-get-settings',
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to load operational settings.')
    }
    return data
  },

  async updateOperationalSettings(
    settings: Omit<OperationalSettings, 'updatedAt'>,
  ): Promise<OperationalSettings> {
    assertOnline()

    if (env.useMockAdapter) {
      assertMockAdminAccess()
      mockStore.settings = {
        ...settings,
        updatedAt: new Date().toISOString(),
      }
      return { ...mockStore.settings }
    }

    const supabase = getSupabaseClient()
    if (!supabase) throw new Error('Backend connection is not configured.')

    // TODO(backend): Invoke `admin-update-settings` Edge Function (owner/admin restricted).
    const { data, error } = await supabase.functions.invoke<OperationalSettings>(
      'admin-update-settings',
      { body: settings },
    )
    if (error || !data) {
      throw new Error(error?.message || 'Unable to update operational settings.')
    }
    return data
  },
}
