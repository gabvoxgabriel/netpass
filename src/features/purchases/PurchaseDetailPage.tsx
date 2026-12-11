import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { PaymentStatusPanel } from '@/features/checkout/PaymentStatusPanel'
import { purchasesService } from '@/services'
import type { PurchaseRecord } from '@/types'

const POLL_INTERVAL_MS = 3_000
const MAX_AUTO_POLL_ATTEMPTS = 20 // 20 x 3s = 60 seconds of automatic polling

function isAwaitingConfirmation(purchase: PurchaseRecord | undefined): boolean {
  if (!purchase) return false
  return (
    purchase.status === 'pending' ||
    purchase.status === 'processing' ||
    (purchase.status === 'paid' && !purchase.voucherAssigned)
  )
}

/**
 * Authoritative purchase/transaction status & voucher detail page (`/app/purchases/:id`).
 * SECURITY RULE: Never marks a transaction as paid from URL query parameters (e.g. `?reference=...`).
 * Always queries backend state (`purchases` then `transactions` fallback) and polls until confirmed.
 */
export function PurchaseDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const [autoPollCount, setAutoPollCount] = useState(0)
  const prevUpdatedAtRef = useRef<number>(0)

  useEffect(() => {
    prevUpdatedAtRef.current = 0
    setAutoPollCount(0)
  }, [id])

  const {
    data: purchase,
    dataUpdatedAt,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['purchases', 'detail', id],
    queryFn: () => purchasesService.getMyPurchaseById(id),
    enabled: Boolean(id),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: (query) => {
      const current = query.state.data
      if (!isAwaitingConfirmation(current)) return false
      if (autoPollCount >= MAX_AUTO_POLL_ATTEMPTS) return false
      return POLL_INTERVAL_MS
    },
  })

  useEffect(() => {
    if (!dataUpdatedAt || dataUpdatedAt === prevUpdatedAtRef.current) return
    const isInitialFetch = prevUpdatedAtRef.current === 0
    prevUpdatedAtRef.current = dataUpdatedAt
    if (!isInitialFetch && isAwaitingConfirmation(purchase)) {
      setAutoPollCount((count) => count + 1)
    }
  }, [dataUpdatedAt, purchase])

  const awaitingConfirmation = isAwaitingConfirmation(purchase)
  const pollLimitReached = awaitingConfirmation && autoPollCount >= MAX_AUTO_POLL_ATTEMPTS
  const isAutoPolling = awaitingConfirmation && !pollLimitReached

  const handleManualRefresh = () => {
    prevUpdatedAtRef.current = 0
    setAutoPollCount(0)
    void refetch()
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/app/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-navy"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <PageHeader
        title="Purchase Details"
        description="Inspect authoritative payment confirmation status and retrieve your assigned INTECU voucher."
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-56 w-full rounded-lg" />
        </div>
      ) : isError || !purchase ? (
        <ErrorStateCard
          title="Purchase not found"
          error={error}
          fallbackMessage="This purchase could not be loaded for your account."
          onRetry={handleManualRefresh}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Dashboard',
            to: '/app/dashboard',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (
        <PaymentStatusPanel
          purchase={purchase}
          isRefreshing={isFetching}
          onRefresh={handleManualRefresh}
          isAutoPolling={isAutoPolling}
          pollLimitReached={pollLimitReached}
        />
      )}
    </div>
  )
}
