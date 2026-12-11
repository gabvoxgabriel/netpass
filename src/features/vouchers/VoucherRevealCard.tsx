import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  WifiOff,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime, maskVoucherCode } from '@/lib/format'
import { copyToClipboard } from '@/lib/utils'
import { useOnlineStatus } from '@/pwa/usePwa'
import { vouchersService } from '@/services'
import type { RetrievedVoucher } from '@/types'

interface VoucherRevealCardProps {
  purchaseId: string
  reference: string
  packageName: string
  dataAllowanceLabel: string
  validityLabel: string
  autoRetrieve?: boolean
}

/**
 * Retrieves owned voucher credentials ONLY via the ownership-checked `get-voucher` service.
 * Security guarantees:
 * - Held strictly in local React component state; cleared on unmount.
 * - Never written to localStorage, sessionStorage, URLs, logs, or analytics.
 */
function getFriendlyVoucherError(error: unknown): string {
  const msg = error instanceof Error ? error.message : ''
  if (
    /functionsfetcherror|functionsrelayerror|relay error|failed to send a request to the edge function/i.test(
      msg,
    )
  ) {
    return "The voucher retrieval service isn't reachable right now. Please try again shortly."
  }
  if (/offline|internet connection|failed to fetch|network/i.test(msg)) {
    return 'Connect to the internet and try again to retrieve your voucher credentials.'
  }
  return msg || 'Could not retrieve your voucher credentials right now.'
}

export function VoucherRevealCard({
  purchaseId,
  reference,
  packageName,
  dataAllowanceLabel,
  validityLabel,
  autoRetrieve = false,
}: VoucherRevealCardProps) {
  const isOnline = useOnlineStatus()
  const [voucher, setVoucher] = useState<RetrievedVoucher | null>(null)
  const [showPlaintext, setShowPlaintext] = useState(true)
  const [copiedField, setCopiedField] = useState<'username' | 'password' | null>(null)

  const retrieveMutation = useMutation({
    mutationFn: () => vouchersService.getOwnedVoucher(purchaseId),
    gcTime: 0,
    onSuccess: (data) => {
      setVoucher(data)
      setShowPlaintext(true)
    },
  })

  useEffect(() => {
    setVoucher(null)
    return () => {
      setVoucher(null)
    }
  }, [purchaseId])

  useEffect(() => {
    if (autoRetrieve && isOnline && !voucher && !retrieveMutation.isPending && !retrieveMutation.isError) {
      retrieveMutation.mutate()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRetrieve, purchaseId])

  const handleCopy = async (value: string, field: 'username' | 'password') => {
    const ok = await copyToClipboard(value)
    if (ok) {
      setCopiedField(field)
      window.setTimeout(() => setCopiedField(null), 2000)
    }
  }

  return (
    <Card className="border-primary/25 bg-white">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {dataAllowanceLabel} • {validityLabel}
            </p>
            <CardTitle className="mt-0.5 flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" />
              {packageName}
            </CardTitle>
          </div>
          <span className="font-mono text-xs text-muted-foreground">{reference}</span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!isOnline && !voucher && (
          <Alert variant="warning">
            <WifiOff className="h-4 w-4" />
            <AlertDescription>
              You are offline. Reconnect to the internet to securely retrieve your voucher credentials.
            </AlertDescription>
          </Alert>
        )}

        {retrieveMutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{getFriendlyVoucherError(retrieveMutation.error)}</AlertDescription>
          </Alert>
        )}

        {!voucher ? (
          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-surface-subtle/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
              <div className="text-xs leading-relaxed text-muted-foreground">
                <p className="font-semibold text-navy">Protected voucher credentials</p>
                <p>Fetched on demand via ownership verification and never cached offline.</p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={!isOnline || retrieveMutation.isPending}
              onClick={() => retrieveMutation.mutate()}
              className="shrink-0"
            >
              {retrieveMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Retrieving...
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  Reveal voucher
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-4 rounded-lg border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-navy">
                  INTECU Portal Login Credentials
                </span>
                <button
                  type="button"
                  onClick={() => setShowPlaintext((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  {showPlaintext ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide credentials
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Show credentials
                    </>
                  )}
                </button>
              </div>

              {/* Username Row */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Username
                </span>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <code className="break-all rounded bg-white px-3 py-2 font-mono text-base font-semibold tracking-wide text-navy ring-1 ring-border">
                    {showPlaintext ? voucher.username : maskVoucherCode(voucher.username)}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleCopy(voucher.username, 'username')}
                    className="shrink-0 sm:min-w-[144px]"
                  >
                    {copiedField === 'username' ? (
                      <>
                        <Check className="h-4 w-4" />
                        Username copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy username
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Password Row */}
              <div className="space-y-1.5 border-t border-blue-200/70 pt-3.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Password
                </span>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <code className="break-all rounded bg-white px-3 py-2 font-mono text-base font-semibold tracking-wide text-navy ring-1 ring-border">
                    {showPlaintext ? voucher.password : '••••••••'}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopy(voucher.password, 'password')}
                    className="shrink-0 sm:min-w-[144px]"
                  >
                    {copiedField === 'password' ? (
                      <>
                        <Check className="h-4 w-4" />
                        Password copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy password
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {voucher.usageSteps.length > 0 && (
              <div className="rounded-md bg-surface-subtle p-3.5">
                <p className="text-xs font-semibold text-navy">How to connect on INTECU Wi-Fi</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
                  {voucher.usageSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            <p className="text-[11px] text-muted-foreground">
              Purchased {formatDateTime(voucher.purchasedAt)}. Retrieved securely on{' '}
              {formatDateTime(voucher.retrievedAt)}.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
