import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Banknote, CheckCircle2, XCircle } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatNaira } from '@/lib/format'
import { adminService } from '@/services'

function getDefaultDates() {
  const now = new Date()
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  return {
    from: thirtyDaysAgo.toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
  }
}

export function AdminReportsPage() {
  const defaults = getDefaultDates()
  const [dateFrom, setDateFrom] = useState(defaults.from)
  const [dateTo, setDateTo] = useState(defaults.to)

  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'reports', dateFrom, dateTo],
    queryFn: () => adminService.getReportSummary({ dateFrom, dateTo }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Inventory Reports"
        description="Filter confirmed sales and current stock levels across INTECU voucher packages."
      />

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 md:max-w-lg">
          <div className="space-y-1.5">
            <Label htmlFor="report-from">From date</Label>
            <Input
              id="report-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-to">To date</Label>
            <Input
              id="report-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      ) : isError || !report ? (
        <ErrorStateCard
          title="Could not generate report"
          error={error}
          fallbackMessage="Unable to fetch the sales and inventory report right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Admin Overview',
            to: '/admin',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Gross Paid Sales</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {formatNaira(report.grossSalesKobo)}
                  </p>
                </div>
                <Banknote className="h-5 w-5 text-emerald-700" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Completed Orders</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {report.completedOrders}
                  </p>
                </div>
                <CheckCircle2 className="h-5 w-5 text-primary" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Failed / Expired</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {report.failedOrExpiredOrders}
                  </p>
                </div>
                <XCircle className="h-5 w-5 text-muted-foreground" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Exceptions</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-navy">
                    {report.exceptionsCount}
                  </p>
                </div>
                <AlertTriangle className="h-5 w-5 text-amber-700" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Package Sales &amp; Stock Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Package</TableHead>
                    <TableHead className="text-right">Units Sold</TableHead>
                    <TableHead className="text-right">Confirmed Revenue</TableHead>
                    <TableHead className="text-right">Available Stock</TableHead>
                    <TableHead className="text-right">Restock Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.byPackage.map((row) => (
                    <TableRow key={row.packageId}>
                      <TableCell className="font-medium text-navy">{row.packageName}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.unitsSold}</TableCell>
                      <TableCell className="text-right tabular-nums font-semibold text-navy">
                        {formatNaira(row.revenueKobo)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{row.availableStock}</TableCell>
                      <TableCell className="text-right">
                        {row.availableStock === 0 ? (
                          <Badge variant="destructive">Depleted</Badge>
                        ) : row.availableStock < 5 ? (
                          <Badge variant="warning">Restock soon</Badge>
                        ) : (
                          <Badge variant="success">Sufficient</Badge>
                        )}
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
