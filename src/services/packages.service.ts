import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { mockStore } from '@/mocks/store'
import type { VoucherPackage } from '@/types'

/**
 * Schema-aligned `packages` columns matching `public.packages` in Supabase:
 * (`id`, `name`, `data_allowance`, `validity`, `price_kobo`, `is_active`, `description`, `created_at`).
 */
export const PACKAGE_SELECT =
  'id, name, data_allowance, validity, price_kobo, is_active, description, created_at'

export function mapPackageRow(row: Record<string, unknown>): VoucherPackage {
  const id = String(row.id)
  const name = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : id
  const dataAllowanceLabel =
    typeof row.data_allowance === 'string' && row.data_allowance.trim()
      ? row.data_allowance.trim()
      : 'Straight Access'
  const validityLabel = typeof row.validity === 'string' ? row.validity.trim() : ''
  const description = typeof row.description === 'string' ? row.description : ''

  return {
    id,
    name,
    dataAllowanceLabel,
    validityLabel,
    description,
    priceKobo: Number(row.price_kobo ?? row.priceKobo ?? 0),
    isActive: Boolean(row.is_active ?? row.isActive ?? false),
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : typeof row.createdAt === 'string'
          ? row.createdAt
          : new Date().toISOString(),
  }
}

export const packagesService = {
  /**
   * Lists publicly available, active INTECU voucher packages (`is_active = true`).
   * Authoritative prices (`priceKobo`) are sourced strictly from `public.packages`.
   */
  async listActivePackages(): Promise<VoucherPackage[]> {
    if (env.useMockAdapter) {
      return mockStore.packages
        .filter((pkg) => pkg.isActive)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Backend connection is not configured.')
    }

    const { data, error } = await supabase
      .from('packages')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    if (error) {
      throw new Error(error.message || 'Failed to load internet voucher packages.')
    }

    return (data ?? []).map((row) => mapPackageRow(row as Record<string, unknown>))
  },

  /**
   * Authoritatively re-fetches a single active package before checkout initiation.
   * Client state MUST NEVER trust a previously cached or URL-passed price.
   */
  async getActivePackageById(packageId: string): Promise<VoucherPackage> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('An active internet connection is required to verify live package pricing.')
    }

    if (env.useMockAdapter) {
      const found = mockStore.packages.find((pkg) => pkg.id === packageId && pkg.isActive)
      if (!found) {
        throw new Error('This voucher package is unavailable or no longer active.')
      }
      return { ...found }
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Backend connection is not configured.')
    }

    const { data, error } = await supabase
      .from('packages')
      .select('*')
      .eq('id', packageId)
      .eq('is_active', true)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        throw new Error('This voucher package is unavailable or no longer active.')
      }
      throw new Error(error.message || 'This voucher package is unavailable or no longer active.')
    }

    if (!data) {
      throw new Error('This voucher package is unavailable or no longer active.')
    }

    return mapPackageRow(data as Record<string, unknown>)
  },

  /**
   * Returns only the integer count of available vouchers for an active package
   * via the read-only `get_package_available_stock` RPC (never exposes voucher credentials).
   * Returns `null` if the RPC is not available or the stock count cannot be determined.
   */
  async getAvailableStockCount(packageId: string): Promise<number | null> {
    if (env.useMockAdapter) {
      return mockStore.adminVouchers.filter(
        (v) => v.packageId === packageId && v.status === 'available',
      ).length
    }

    const supabase = getSupabaseClient()
    if (!supabase) return null

    const { data, error } = await supabase.rpc('get_package_available_stock', {
      p_package_id: packageId,
    })

    if (error || typeof data !== 'number' || !Number.isFinite(data)) {
      return null
    }

    return Math.max(0, Math.floor(data))
  },
}
