import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Eye, Search } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/StateViews'
import { PaymentStatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateTime, formatNaira } from '@/lib/format'
import { adminService } from '@/services'
import type { AdminTransactionRecord, PaymentStatus } from '@/types'

export function AdminTransactionsPage() {
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [selectedTx, setSelectedTx] = useState<AdminTransactionRecord | null>(null)

  const {
    data: transactions,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'transactions', statusFilter, search],
    queryFn: () => adminService.listTransactions({ status: statusFilter, search }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions & Fulfilment"
        description="Search student orders and inspect authoritative payment and voucher fulfilment statuses."
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search reference, student name, email, or package..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(val) => setStatusFilter(val as PaymentStatus | 'all')}
          >
            <SelectTrigger aria-label="Filter by payment status">
              <SelectValue placeholder="All payment statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="processing">Processing</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="fulfilment_exception">Fulfilment Exception</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : isError ? (
        <ErrorStateCard
          title="Could not load transactions"
          error={error}
          fallbackMessage="Unable to fetch student transactions right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Admin Overview',
            to: '/admin',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (transactions ?? []).length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="No records matched your current search or payment status filter."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Package</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Fulfilment</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Inspect</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(transactions ?? []).map((tx) => (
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
                    <TableCell className="text-xs text-muted-foreground">
                      {tx.voucherAssigned ? 'Voucher assigned' : 'Unassigned'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(tx.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelectedTx(tx)}>
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(selectedTx)} onOpenChange={(open) => !open && setSelectedTx(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transaction Inspection</DialogTitle>
            <DialogDescription>
              Reference {selectedTx?.reference} • Read-only operational audit details.
            </DialogDescription>
          </DialogHeader>

          {selectedTx && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Authoritative Status</span>
                <PaymentStatusBadge status={selectedTx.status} />
              </div>
              <Separator />
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Student</dt>
                  <dd className="mt-0.5 font-medium text-navy">{selectedTx.studentName}</dd>
                  <dd className="text-xs text-muted-foreground">{selectedTx.studentEmail}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Package &amp; Amount</dt>
                  <dd className="mt-0.5 font-medium text-navy">{selectedTx.packageName}</dd>
                  <dd className="tabular-nums text-xs font-semibold text-navy">
                    {formatNaira(selectedTx.amountKobo)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Voucher Allocation</dt>
                  <dd className="mt-0.5 font-medium text-navy">
                    {selectedTx.voucherAssigned ? 'Assigned to student account' : 'Not assigned'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Gateway Provider</dt>
                  <dd className="mt-0.5 text-foreground">
                    {selectedTx.gatewayProvider || 'Not recorded'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Created At</dt>
                  <dd className="mt-0.5 text-foreground">{formatDateTime(selectedTx.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Last Updated</dt>
                  <dd className="mt-0.5 text-foreground">{formatDateTime(selectedTx.updatedAt)}</dd>
                </div>
              </dl>

              {selectedTx.failureReason && (
                <div className="rounded-md border border-red-200 bg-red-50/70 p-3 text-xs text-red-900">
                  <p className="font-semibold">Operational note / failure reason</p>
                  <p className="mt-1">{selectedTx.failureReason}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
