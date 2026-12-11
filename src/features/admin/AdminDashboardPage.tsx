import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  LayoutDashboard,
  Package,
  Ticket,
  Upload,
} from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { PaymentStatusBadge } from '@/components/StatusBadge'
import { ViewSwitcher } from '@/components/ViewSwitcher'
import { Badge } from '@/components/ui/badge'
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
import { adminService } from '@/services'

export function AdminDashboardPage() {
  const { user } = useAuth()

  const {
    data: overview,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminService.getOverview(),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrator Overview"
        description="Live operational summary across voucher inventory, active packages, and student transactions."
        actions={
          <>
            <Button asChild size="sm">
              <Link to="/admin/vouchers">
                <Upload className="h-4 w-4" />
                Upload vouchers
              </Link>
            </Button>
            <ViewSwitcher role={user?.role} compact />
          </>
        }
      />

      {isLoading ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      ) : isError || !overview ? (
        <ErrorStateCard
          title="Could not load admin overview"
          error={error}
          fallbackMessage="Unable to fetch operational metrics right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Switch to Student View',
            to: '/app/dashboard',
            icon: <LayoutDashboard className="h-4 w-4" />,
          }}
        />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Confirmed Sales</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {formatNaira(overview.totalRevenueKobo)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {overview.paidOrdersCount} paid orders
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Banknote className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Available Stock</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {overview.availableVouchersCount}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Ready for assignment</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                  <Ticket className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Active Packages</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {overview.activePackagesCount}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Visible to students</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-subtle text-navy">
                  <Package className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Pending / Exceptions
                  </p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {overview.pendingOrExceptionCount}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Requires monitoring</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Stock Overview */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base">Voucher Stock Overview</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Stock breakdown across packages. Never exposes unused codes to students.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/admin/vouchers">
                  Manage inventory
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Package</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">Reserved</TableHead>
                    <TableHead className="text-right">Sold</TableHead>
                    <TableHead className="text-right">Disabled</TableHead>
                    <TableHead className="text-right">Health</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.stockByPackage.map((row) => (
                    <TableRow key={row.packageId}>
                      <TableCell className="font-medium text-navy">{row.packageName}</TableCell>
                      <TableCell className="text-right tabular-nums font-semibold text-navy">
                        {row.availableCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {row.reservedCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {row.soldCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {row.disabledCount}
                      </TableCell>
                      <TableCell className="text-right">
                        {row.availableCount === 0 ? (
                          <Badge variant="destructive">Out of stock</Badge>
                        ) : row.availableCount < 5 ? (
                          <Badge variant="warning">Low stock</Badge>
                        ) : (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Healthy
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Recent Transactions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base">Recent Activity</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Latest payment attempts and backend fulfilment states.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/admin/transactions">
                  All transactions
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.recentTransactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="font-mono text-xs font-medium text-navy">
                        {tx.reference}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-navy">{tx.studentName}</p>
                        <p className="text-xs text-muted-foreground">{tx.studentEmail}</p>
                      </TableCell>
                      <TableCell>{tx.packageName}</TableCell>
                      <TableCell className="tabular-nums font-semibold text-navy">
                        {formatNaira(tx.amountKobo)}
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={tx.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(tx.updatedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
