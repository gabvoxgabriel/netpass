import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Clock,
  Package,
  ReceiptText,
  Ticket,
} from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/StateViews'
import { PaymentStatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateTime, formatNaira } from '@/lib/format'
import { purchasesService } from '@/services'

export function StudentDashboardPage() {
  const { user } = useAuth()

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

  const allPurchases = purchases ?? []
  const confirmedVouchersCount = allPurchases
    .filter((p) => p.status === 'paid' && p.voucherAssigned)
    .reduce((sum, p) => sum + Math.max(1, p.quantity ?? p.purchaseIds?.length ?? 1), 0)
  const attentionCount = allPurchases.filter(
    (p) =>
      p.status === 'pending' ||
      p.status === 'processing' ||
      p.status === 'fulfilment_exception',
  ).length

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.fullName?.split(' ')[0] ?? 'Student'}`}
        description="Overview of your purchased INTECU internet vouchers and recent payment activity."
        actions={
          <>
            <Button asChild size="sm">
              <Link to="/app/packages">
                <Package className="h-4 w-4" />
                Buy voucher
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/app/vouchers">
                <Ticket className="h-4 w-4" />
                My Vouchers
              </Link>
            </Button>
          </>
        }
      />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Confirmed Vouchers</p>
              <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                {isLoading ? '—' : confirmedVouchersCount}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
              <Ticket className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Pending / Verifying</p>
              <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                {isLoading ? '—' : attentionCount}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Orders</p>
              <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                {isLoading ? '—' : allPurchases.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-subtle text-navy">
              <ReceiptText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Purchases */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Recent Purchases</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Click any order to check authoritative payment status or retrieve your voucher.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/packages">
              Browse packages
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : isError ? (
            <div className="p-5">
              <ErrorStateCard
                title="Could not load purchase history"
                error={error}
                fallbackMessage="Unable to fetch your recent purchases right now."
                onRetry={() => refetch()}
                isRetrying={isFetching}
                secondaryAction={{
                  label: 'Browse packages',
                  to: '/app/packages',
                  icon: <Package className="h-4 w-4" />,
                }}
              />
            </div>
          ) : allPurchases.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No purchases yet"
                description="Select an OAU INTECU package to buy your first voucher online."
                action={
                  <Button asChild>
                    <Link to="/app/packages">Explore packages</Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {/* Desktop / Tablet Table */}
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Package</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allPurchases.map((purchase) => {
                      const qty = Math.max(1, purchase.quantity ?? purchase.purchaseIds?.length ?? 1)
                      return (
                        <TableRow key={purchase.id}>
                          <TableCell>
                            <p className="font-medium text-navy">
                              {purchase.packageName}
                              {qty > 1 && (
                                <span className="ml-1.5 inline-flex items-center rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                                  ×{qty}
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {purchase.dataAllowanceLabel} • {purchase.validityLabel}
                            </p>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {purchase.reference}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {formatDateTime(purchase.createdAt)}
                          </TableCell>
                          <TableCell className="tabular-nums font-semibold text-navy">
                            {formatNaira(purchase.amountKobo)}
                          </TableCell>
                          <TableCell>
                            <PaymentStatusBadge status={purchase.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button asChild size="sm" variant="outline">
                              <Link to={`/app/purchases/${purchase.transactionId ?? purchase.id}`}>
                                {purchase.status === 'paid' && purchase.voucherAssigned
                                  ? qty > 1
                                    ? `View ${qty} vouchers`
                                    : 'View voucher'
                                  : 'Details'}
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards (zero horizontal overflow on narrow viewports) */}
              <div className="divide-y divide-border sm:hidden">
                {allPurchases.map((purchase) => {
                  const qty = Math.max(1, purchase.quantity ?? purchase.purchaseIds?.length ?? 1)
                  return (
                    <div key={purchase.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-navy">
                            {purchase.packageName}
                            {qty > 1 && (
                              <span className="ml-1.5 inline-flex items-center rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                                ×{qty}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {purchase.dataAllowanceLabel} • {purchase.validityLabel}
                          </p>
                        </div>
                        <span className="tabular-nums text-sm font-bold text-navy">
                          {formatNaira(purchase.amountKobo)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <PaymentStatusBadge status={purchase.status} />
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {purchase.reference}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(purchase.createdAt)}
                        </span>
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/app/purchases/${purchase.transactionId ?? purchase.id}`}>
                            {purchase.status === 'paid' && purchase.voucherAssigned
                              ? qty > 1
                                ? `View ${qty} vouchers`
                                : 'View voucher'
                              : 'Inspect'}
                          </Link>
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
