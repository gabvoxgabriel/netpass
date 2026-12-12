import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Package, Ticket } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/StateViews'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, formatNaira } from '@/lib/format'
import { purchasesService } from '@/services'
import { VoucherRevealCard } from './VoucherRevealCard'

export function StudentVouchersPage() {
  const {
    data: purchases,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['purchases', 'mine'],
    queryFn: () => purchasesService.listMyPurchases(),
  })

  const fulfilledPurchases = (purchases ?? []).filter(
    (p) => p.status === 'paid' && p.voucherAssigned,
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Vouchers"
        description="Retrieve and copy INTECU internet access vouchers from your confirmed purchases anytime."
        actions={
          <Button asChild size="sm">
            <Link to="/app/packages">
              <Package className="h-4 w-4" />
              Buy another voucher
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      ) : isError ? (
        <ErrorStateCard
          title="Could not load your vouchers"
          error={error}
          fallbackMessage="Unable to fetch your purchased vouchers right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Dashboard',
            to: '/app/dashboard',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : fulfilledPurchases.length === 0 ? (
        <EmptyState
          icon={<Ticket className="h-5 w-5" />}
          title="No confirmed vouchers yet"
          description="Once you purchase a package and backend payment verification completes, your voucher will appear here automatically."
          action={
            <Button asChild>
              <Link to="/app/packages">Browse available packages</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {fulfilledPurchases.map((purchase) => {
            const qty = Math.max(1, purchase.quantity ?? purchase.purchaseIds?.length ?? 1)
            return (
              <div key={purchase.id} className="space-y-2">
                <VoucherRevealCard
                  purchaseId={purchase.id}
                  transactionId={purchase.transactionId}
                  purchaseIds={purchase.purchaseIds}
                  quantity={qty}
                  reference={purchase.reference}
                  packageName={purchase.packageName}
                  dataAllowanceLabel={purchase.dataAllowanceLabel}
                  validityLabel={purchase.validityLabel}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                  <span>
                    Purchased {formatDateTime(purchase.paidAt ?? purchase.createdAt)} •{' '}
                    <strong className="tabular-nums text-navy">
                      {formatNaira(purchase.amountKobo)}
                    </strong>
                    {qty > 1 ? ` (${qty} vouchers)` : ''}
                  </span>
                  <Link
                    to={`/app/purchases/${purchase.transactionId ?? purchase.id}`}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    View purchase receipt
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
