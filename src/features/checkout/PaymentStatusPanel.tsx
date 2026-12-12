import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HelpCircle,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { PaymentStatusBadge } from '@/components/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { VoucherRevealCard } from '@/features/vouchers/VoucherRevealCard'
import { formatDateTime, formatNaira } from '@/lib/format'
import { copyToClipboard } from '@/lib/utils'
import type { PurchaseRecord } from '@/types'

interface PaymentStatusPanelProps {
  purchase: PurchaseRecord
  isRefreshing: boolean
  onRefresh: () => void
  gatewayMessage?: string
  isAutoPolling?: boolean
  pollLimitReached?: boolean
}

/**
 * Renders every authoritative backend payment state honestly.
 * Never fakes confirmation or reveals a voucher unless `status === 'paid'` and `voucherAssigned === true`.
 */
export function PaymentStatusPanel({
  purchase,
  isRefreshing,
  onRefresh,
  gatewayMessage,
  isAutoPolling = false,
  pollLimitReached = false,
}: PaymentStatusPanelProps) {
  const [copiedRef, setCopiedRef] = useState(false)
  const quantity = Math.max(1, purchase.quantity ?? purchase.purchaseIds?.length ?? 1)
  const unitPriceKobo = purchase.unitPriceKobo ?? Math.round(purchase.amountKobo / quantity)

  const handleCopyReference = async () => {
    const ok = await copyToClipboard(purchase.reference)
    if (ok) {
      setCopiedRef(true)
      window.setTimeout(() => setCopiedRef(false), 2000)
    }
  }

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      {(purchase.status === 'pending' || purchase.status === 'processing') && (
        <Alert variant={pollLimitReached ? 'warning' : 'info'}>
          {pollLimitReached ? (
            <Clock className="h-4 w-4" />
          ) : (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
          <AlertTitle>
            {pollLimitReached
              ? 'Still awaiting payment confirmation from Novac'
              : 'Confirming your payment with Novac...'}
          </AlertTitle>
          <AlertDescription className="space-y-2">
            {pollLimitReached ? (
              <p>
                Automatic checks paused after a minute, and we have not received final confirmation
                from Novac yet. If you completed payment, please do not pay twice — click{' '}
                <strong>Refresh status</strong> to check again shortly.
              </p>
            ) : (
              <p>
                {isAutoPolling
                  ? 'We are checking automatically every 3 seconds until Novac confirms your payment and assigns your voucher. This usually takes a few moments.'
                  : 'We are awaiting final confirmation from Novac before assigning your voucher. Click Refresh status shortly to check for updates.'}
              </p>
            )}
            {gatewayMessage && <p className="text-xs opacity-90">{gatewayMessage}</p>}
            <div className="pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="bg-white"
              >
                <RefreshCw className={isRefreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
                {isRefreshing ? 'Checking status...' : 'Refresh status'}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {purchase.status === 'paid' && purchase.voucherAssigned && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>
            {quantity > 1
              ? `Payment confirmed — ${quantity} vouchers ready`
              : 'Payment confirmed — voucher ready'}
          </AlertTitle>
          <AlertDescription>
            Your payment has been verified by the backend. Your{' '}
            {quantity > 1 ? `${quantity} vouchers are` : 'voucher is'} ready below and saved in
            your NETPASS account under My Vouchers. Save your voucher now so you can access it even
            when offline.
          </AlertDescription>
        </Alert>
      )}

      {purchase.status === 'paid' && !purchase.voucherAssigned && (
        <Alert variant="info">
          <Loader2 className="h-4 w-4 animate-spin" />
          <AlertTitle>Payment confirmed — assigning voucher</AlertTitle>
          <AlertDescription>
            Payment succeeded and voucher allocation is being finalised by the server. Refresh in a
            few seconds.
          </AlertDescription>
        </Alert>
      )}

      {purchase.status === 'failed' && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertTitle>Payment failed</AlertTitle>
          <AlertDescription>
            {purchase.failureReason ||
              'The payment could not be completed. No voucher was charged or assigned. You may try checking out again.'}
          </AlertDescription>
        </Alert>
      )}

      {purchase.status === 'expired' && (
        <Alert variant="default">
          <Clock className="h-4 w-4" />
          <AlertTitle>Payment session expired</AlertTitle>
          <AlertDescription>
            {purchase.failureReason ||
              'This checkout session expired before payment confirmation was received. Start a new checkout to purchase a voucher.'}
          </AlertDescription>
        </Alert>
      )}

      {purchase.status === 'fulfilment_exception' && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Fulfilment attention required — do not pay twice</AlertTitle>
          <AlertDescription>
            {purchase.failureReason ||
              'Your payment was recorded, but automatic voucher assignment encountered an exception. Please keep your payment reference below and contact campus support.'}
          </AlertDescription>
        </Alert>
      )}

      {purchase.status === 'refunded' && (
        <Alert variant="default">
          <RotateCcw className="h-4 w-4" />
          <AlertTitle>Order refunded</AlertTitle>
          <AlertDescription>
            {purchase.failureReason ||
              'This transaction has been marked refunded by NETPASS operations.'}
          </AlertDescription>
        </Alert>
      )}

      {/* Immediate Voucher Retrieval ONLY when backend confirms `paid` + `voucherAssigned` */}
      {purchase.status === 'paid' && purchase.voucherAssigned && (
        <VoucherRevealCard
          purchaseId={purchase.id}
          transactionId={purchase.transactionId}
          purchaseIds={purchase.purchaseIds}
          quantity={quantity}
          reference={purchase.reference}
          packageName={purchase.packageName}
          dataAllowanceLabel={purchase.dataAllowanceLabel}
          validityLabel={purchase.validityLabel}
          autoRetrieve
        />
      )}

      {/* Authoritative Order Record */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Order &amp; Verification Record</CardTitle>
            <PaymentStatusBadge status={purchase.status} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Payment Reference</dt>
              <dd className="mt-1 flex items-center gap-2">
                <span className="font-mono font-semibold text-navy">{purchase.reference}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyReference()}
                  className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-surface-subtle hover:text-navy"
                >
                  {copiedRef ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-700" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Amount</dt>
              <dd className="mt-1 tabular-nums font-semibold text-navy">
                {formatNaira(purchase.amountKobo)}
                {quantity > 1 && (
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    ({formatNaira(unitPriceKobo)} × {quantity})
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Package</dt>
              <dd className="mt-1 font-medium text-navy">
                {purchase.packageName}
                {quantity > 1 ? ` × ${quantity}` : ''} ({purchase.dataAllowanceLabel} •{' '}
                {purchase.validityLabel})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Quantity</dt>
              <dd className="mt-1 tabular-nums font-medium text-navy">
                {quantity} {quantity === 1 ? 'voucher' : 'vouchers'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Created</dt>
              <dd className="mt-1 text-foreground">{formatDateTime(purchase.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Last Verified Update</dt>
              <dd className="mt-1 text-foreground">{formatDateTime(purchase.updatedAt)}</dd>
            </div>
            {purchase.paidAt && (
              <div>
                <dt className="text-xs text-muted-foreground">Confirmed At</dt>
                <dd className="mt-1 text-foreground">{formatDateTime(purchase.paidAt)}</dd>
              </div>
            )}
          </dl>

          <Separator />

          <div className="flex flex-wrap items-center gap-2.5">
            {(purchase.status === 'pending' ||
              purchase.status === 'processing' ||
              (purchase.status === 'paid' && !purchase.voucherAssigned)) && (
              <Button type="button" onClick={onRefresh} disabled={isRefreshing}>
                <RefreshCw className={isRefreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
                {isRefreshing ? 'Checking status...' : 'Refresh status'}
              </Button>
            )}

            {(purchase.status === 'failed' || purchase.status === 'expired') && (
              <Button asChild>
                <Link to={`/checkout/${purchase.packageId}`}>Try checkout again</Link>
              </Button>
            )}

            {purchase.status === 'fulfilment_exception' && (
              <Button asChild variant="outline">
                <Link to="/support">
                  <HelpCircle className="h-4 w-4" />
                  Contact campus support
                </Link>
              </Button>
            )}

            <Button asChild variant="outline">
              <Link to="/app/dashboard">Go to Student Dashboard</Link>
            </Button>

            {purchase.status === 'paid' && (
              <Button asChild variant="ghost">
                <Link to="/app/vouchers">Open My Vouchers</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
