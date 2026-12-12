import type { UserRole } from './auth'

/**
 * Authoritative backend/gateway payment & fulfilment states.
 * Never assume payment success from redirect query parameters alone.
 */
export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'expired'
  | 'fulfilment_exception'
  | 'refunded'

/**
 * Authoritative voucher inventory states managed strictly server-side.
 * Never exposed to student clients.
 */
export type VoucherStockStatus = 'available' | 'reserved' | 'sold' | 'disabled'

/**
 * Monetary amounts are stored strictly as integer kobo (1 NGN = 100 kobo)
 * returned by the backend/adapter. Client code never computes authoritative prices.
 */
export interface VoucherPackage {
  id: string
  name: string
  dataAllowanceLabel: string
  validityLabel: string
  description: string
  priceKobo: number
  isActive: boolean
  createdAt: string
}

/**
 * Student purchase history record.
 * Intentionally excludes raw voucher codes so list endpoints and caches never expose secrets.
 */
export interface PurchaseRecord {
  id: string
  transactionId?: string | null
  purchaseIds?: string[]
  quantity?: number
  unitPriceKobo?: number
  reference: string
  userId: string
  packageId: string
  voucherId?: string | null
  packageName: string
  dataAllowanceLabel: string
  validityLabel: string
  amountKobo: number
  status: PaymentStatus
  voucherAssigned: boolean
  createdAt: string
  updatedAt: string
  paidAt?: string | null
  failureReason?: string | null
}

export interface RetrievedVoucherCredential {
  purchaseId: string
  username: string
  password: string
}

/**
 * Owned voucher(s) returned ONLY by the ownership-checked `get-voucher` endpoint.
 * Must NEVER be written to localStorage, URLs, logs, analytics, or service worker caches.
 */
export interface RetrievedVoucher {
  purchaseId: string
  transactionId?: string | null
  reference: string
  packageName: string
  dataAllowanceLabel: string
  validityLabel: string
  quantity: number
  username: string
  password: string
  vouchers: RetrievedVoucherCredential[]
  purchasedAt: string
  retrievedAt: string
  usageSteps: string[]
}

export interface AdminVoucherStockItem {
  id: string
  packageId: string
  packageName: string
  maskedCode: string
  batchRef: string
  status: VoucherStockStatus
  uploadedBy: string
  createdAt: string
  assignedPurchaseRef?: string | null
}

export interface AdminTransactionRecord {
  id: string
  reference: string
  studentId: string
  studentName: string
  studentEmail: string
  packageId: string
  packageName: string
  amountKobo: number
  status: PaymentStatus
  voucherAssigned: boolean
  gatewayProvider?: string | null
  createdAt: string
  updatedAt: string
  failureReason?: string | null
}

export interface AdminStudentAccount {
  id: string
  fullName: string
  email: string
  matricNumber?: string | null
  role: UserRole
  totalPurchases: number
  paidPurchases: number
  totalSpentKobo: number
  lastPurchaseAt?: string | null
  createdAt: string
}

export interface PackageStockSummary {
  packageId: string
  packageName: string
  availableCount: number
  reservedCount: number
  soldCount: number
  disabledCount: number
}

export interface AdminOverviewMetrics {
  totalRevenueKobo: number
  paidOrdersCount: number
  pendingOrExceptionCount: number
  activePackagesCount: number
  availableVouchersCount: number
  stockByPackage: PackageStockSummary[]
  recentTransactions: AdminTransactionRecord[]
}

export interface AdminReportRow {
  packageId: string
  packageName: string
  unitsSold: number
  revenueKobo: number
  availableStock: number
}

export interface AdminReportSummary {
  dateFrom: string
  dateTo: string
  grossSalesKobo: number
  completedOrders: number
  failedOrExpiredOrders: number
  exceptionsCount: number
  byPackage: AdminReportRow[]
}

export interface OperationalSettings {
  checkoutEnabled: boolean
  lowStockThreshold: number
  supportDeskLocation: string
  supportHours: string
  operationalNotice: string
  updatedAt: string
}
