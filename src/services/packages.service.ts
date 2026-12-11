import { env } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase'
import { mockStore } from '@/mocks/store'
import type { VoucherPackage } from '@/types'

/**
 * Schema-aligned `packages` columns matching `public.packages` in Supabase
 * (`id`, `name`, `data_allowance`, `validity`, `description`, `price_kobo`, `is_active`, `created_at`).
 */
export const PACKAGE_SELECT =
  'id, name, data_allowance, validity, description, price_kobo, is_active, created_at'

const DEFAULT_PACKAGE_COPY: Record<
  string,
  Pick<VoucherPackage, 'name' | 'dataAllowanceLabel' | 'validityLabel' | 'description'>
> = {
  '4h-campus-pass': {
    name: '4-Hour Campus Pass',
    dataAllowanceLabel: 'Straight Access',
    validityLabel: '4 Hours',
    description:
      '4 hours of uninterrupted straight campus internet access. Perfect for quick research, assignments, and lecture downloads.',
  },
  '14d-student-pass': {
    name: '14-Day Student Pass',
    dataAllowanceLabel: 'Straight Access',
    validityLabel: '14 Days',
    description:
      '14 days of uninterrupted straight campus internet access. Balanced for coursework, laboratory sessions, and online classes.',
  },
  '1m-scholar-pass': {
    name: '1-Month Scholar Pass',
    dataAllowanceLabel: 'Straight Access',
    validityLabel: '1 Month',
    description:
      '1 full month of uninterrupted straight campus internet access. Maximum access for final-year research, streaming, and continuous online study.',
  },
}

export function mapPackageRow(row: Record<string, unknown>): VoucherPackage {
  const id = String(row.id)
  const fallback = DEFAULT_PACKAGE_COPY[id]
  const rawName = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : null
  const rawAllowance =
    typeof row.data_allowance === 'string' && row.data_allowance.trim()
      ? row.data_allowance.trim()
      : null
  const rawValidity =
    typeof row.validity === 'string' && row.validity.trim() ? row.validity.trim() : null
  const rawDescription =
    typeof row.description === 'string' && row.description.trim() ? row.description.trim() : null

  return {
    id,
    name: rawName ?? fallback?.name ?? id,
    dataAllowanceLabel: rawAllowance ?? fallback?.dataAllowanceLabel ?? 'Straight Access',
    validityLabel: rawValidity ?? fallback?.validityLabel ?? '',
    description:
      rawDescription ??
      fallback?.description ??
      'Uninterrupted straight OAU INTECU campus internet access.',
    priceKobo: Number(row.price_kobo ?? row.priceKobo ?? 0),
    isActive: Boolean(row.is_active ?? row.isActive ?? false),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
  }
}

export const packagesService = {
  /**
   * Lists publicly available, active INTECU voucher packages.
   * Authoritative prices (`priceKobo`) are sourced strictly from the backend.
   */
  async listActivePackages(): Promise<VoucherPackage[]> {
    if (env.useMockAdapter) {
      return mockStore.packages
        .filter((pkg) => pkg.isActive)
        .sort((a, b) => a.priceKobo - b.priceKobo || a.createdAt.localeCompare(b.createdAt))
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      throw new Error('Backend connection is not configured.')
    }

    const { data, error } = await supabase
      .from('packages')
      .select(PACKAGE_SELECT)
      .eq('is_active', true)
      .order('price_kobo', { ascending: true })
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
      .select(PACKAGE_SELECT)
      .eq('id', packageId)
      .eq('is_active', true)
      .single()

    if (error || !data) {
      throw new Error('This voucher package is unavailable or no longer active.')
    }

    return mapPackageRow(data as Record<string, unknown>)
  },
}
