import type {
  AdminStudentAccount,
  AdminTransactionRecord,
  AdminVoucherStockItem,
  AuthSession,
  OperationalSettings,
  PurchaseRecord,
  VoucherPackage,
} from '@/types'
import {
  INITIAL_MOCK_ADMIN_TRANSACTIONS,
  INITIAL_MOCK_ADMIN_VOUCHERS,
  INITIAL_MOCK_PACKAGES,
  INITIAL_MOCK_PURCHASES,
  INITIAL_MOCK_SETTINGS,
  INITIAL_MOCK_STUDENTS,
} from './data'

/**
 * Strictly in-memory mock store for frontend development when the backend is not connected.
 * NEVER persists voucher codes, auth roles, or personal transactions to browser storage.
 */
class MockMemoryStore {
  session: AuthSession | null = null
  packages: VoucherPackage[] = structuredClone(INITIAL_MOCK_PACKAGES)
  purchases: PurchaseRecord[] = structuredClone(INITIAL_MOCK_PURCHASES)
  adminVouchers: AdminVoucherStockItem[] = structuredClone(INITIAL_MOCK_ADMIN_VOUCHERS)
  adminTransactions: AdminTransactionRecord[] = structuredClone(INITIAL_MOCK_ADMIN_TRANSACTIONS)
  adminStudents: AdminStudentAccount[] = structuredClone(INITIAL_MOCK_STUDENTS)
  settings: OperationalSettings = structuredClone(INITIAL_MOCK_SETTINGS)
  private authListeners = new Set<(session: AuthSession | null) => void>()

  setSession(next: AuthSession | null): void {
    this.session = next
    for (const listener of this.authListeners) {
      listener(next)
    }
  }

  subscribeAuth(listener: (session: AuthSession | null) => void): () => void {
    this.authListeners.add(listener)
    return () => {
      this.authListeners.delete(listener)
    }
  }
}

export const mockStore = new MockMemoryStore()
