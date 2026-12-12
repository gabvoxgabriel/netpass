import type { PaymentStatus, RetrievedVoucher, VoucherStockStatus } from './domain'

export interface CreateCheckoutRequest {
  packageId: string
  quantity?: number
  idempotencyKey: string
}

export interface CreateCheckoutResponse {
  purchaseId: string
  transactionId?: string
  reference: string
  status: PaymentStatus
  quantity: number
  unitPriceKobo?: number
  authoritativeAmountKobo: number
  packageId: string
  packageName: string
  /**
   * Hosted payment gateway URL returned by the backend Edge Function (`create-checkout`).
   * Null when backend gateway integration is not yet connected.
   */
  authorizationUrl: string | null
  checkoutUrl?: string | null
  expiresAt: string | null
  message?: string
}

export interface GetVoucherRequest {
  purchaseId?: string
  transactionId?: string
  purchaseIds?: string[]
}

export type GetVoucherResponse = RetrievedVoucher

export interface AdminVoucherUploadRow {
  username: string
  password: string
  packageId: string
  batchRef?: string
}

export interface AdminUploadVouchersRequest {
  rows: AdminVoucherUploadRow[]
  sourceFilename?: string
}

export interface AdminVoucherUploadRejectedRow {
  index: number
  reason: string
}

export interface AdminUploadVouchersResponse {
  insertedCount: number
  duplicateCount?: number
  skippedDuplicatesCount: number
  rejectedRows?: AdminVoucherUploadRejectedRow[]
  batchRef: string
}

export interface AdminCreatePackageRequest {
  id?: string
  name: string
  dataAllowanceLabel: string
  validityLabel: string
  description: string
  priceKobo: number
  isActive: boolean
}

export interface AdminUpdatePackageRequest {
  id: string
  name: string
  dataAllowanceLabel: string
  validityLabel: string
  description: string
  priceKobo: number
  isActive: boolean
}

export type AdminUpsertPackageRequest = AdminUpdatePackageRequest

export interface AdminVoucherFilter {
  packageId?: string
  status?: VoucherStockStatus | 'all'
  search?: string
}

export interface AdminTransactionFilter {
  status?: PaymentStatus | 'all'
  search?: string
}

export interface AdminReportFilter {
  dateFrom: string
  dateTo: string
}
