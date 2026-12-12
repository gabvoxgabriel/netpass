import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  WifiOff,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime, maskVoucherCode } from '@/lib/format'
import { copyToClipboard } from '@/lib/utils'
import { downloadVoucherPng, downloadVoucherTxt } from '@/lib/voucherDownload'
import { useOnlineStatus } from '@/pwa/usePwa'
import { vouchersService } from '@/services'
import type { RetrievedVoucher } from '@/types'

interface VoucherRevealCardProps {
  purchaseId: string
  transactionId?: string | null
  purchaseIds?: string[]
  quantity?: number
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
 * - Offline downloads (PNG / TXT) are generated purely in memory from the authenticated response.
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
  transactionId,
  purchaseIds,
  quantity,
  reference,
  packageName,
  dataAllowanceLabel,
  validityLabel,
  autoRetrieve = false,
}: VoucherRevealCardProps) {
  const isOnline = useOnlineStatus()
  const [voucher, setVoucher] = useState<RetrievedVoucher | null>(null)
  const [showPlaintext, setShowPlaintext] = useState(true)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [downloadingPng, setDownloadingPng] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const retrieveMutation = useMutation({
    mutationFn: () =>
      vouchersService.getOwnedVouchers({
        purchaseId,
        transactionId: transactionId ?? undefined,
        purchaseIds,
      }),
    gcTime: 0,
    onSuccess: (data) => {
      setVoucher(data)
      setShowPlaintext(true)
      setDownloadError(null)
    },
  })

  useEffect(() => {
    setVoucher(null)
    setDownloadError(null)
    return () => {
      setVoucher(null)
    }
  }, [purchaseId, transactionId])

  useEffect(() => {
    if (
      autoRetrieve &&
      isOnline &&
      !voucher &&
      !retrieveMutation.isPending &&
      !retrieveMutation.isError
    ) {
      retrieveMutation.mutate()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRetrieve, purchaseId, transactionId])

  const handleCopy = async (value: string, key: string) => {
    const ok = await copyToClipboard(value)
    if (ok) {
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 2000)
    }
  }

  const resolvedVouchers = voucher
    ? voucher.vouchers.length > 0
      ? voucher.vouchers
      : [
          {
            purchaseId: voucher.purchaseId,
            username: voucher.username,
            password: voucher.password,
          },
        ]
    : []

  const displayQuantity = voucher ? resolvedVouchers.length : (quantity ?? purchaseIds?.length ?? 1)
  const resolvedReference = voucher?.reference || reference
  const resolvedPackageName = voucher?.packageName || packageName
  const resolvedAllowance = voucher?.dataAllowanceLabel || dataAllowanceLabel
  const resolvedValidity = voucher?.validityLabel || validityLabel

  const handleDownloadPng = async () => {
    if (!voucher || resolvedVouchers.length === 0) return
    setDownloadError(null)
    setDownloadingPng(true)
    try {
      await downloadVoucherPng({
        reference: resolvedReference,
        packageName: resolvedPackageName,
        dataAllowanceLabel: resolvedAllowance,
        validityLabel: resolvedValidity,
        purchasedAt: voucher.purchasedAt,
        vouchers: resolvedVouchers,
        usageSteps: voucher.usageSteps,
      })
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : 'Unable to generate voucher image. Try Download TXT instead.',
      )
    } finally {
      setDownloadingPng(false)
    }
  }

  const handleDownloadTxt = () => {
    if (!voucher || resolvedVouchers.length === 0) return
    setDownloadError(null)
    try {
      downloadVoucherTxt({
        reference: resolvedReference,
        packageName: resolvedPackageName,
        dataAllowanceLabel: resolvedAllowance,
        validityLabel: resolvedValidity,
        purchasedAt: voucher.purchasedAt,
        vouchers: resolvedVouchers,
        usageSteps: voucher.usageSteps,
      })
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to generate text voucher receipt.',
      )
    }
  }

  return (
    <Card className="border-primary/25 bg-white">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {resolvedAllowance} • {resolvedValidity}
            </p>
            <CardTitle className="mt-0.5 flex flex-wrap items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" />
              <span>{resolvedPackageName}</span>
              {displayQuantity > 1 && (
                <Badge variant="default" className="text-[11px]">
                  {displayQuantity} vouchers
                </Badge>
              )}
            </CardTitle>
          </div>
          <span className="font-mono text-xs text-muted-foreground">{resolvedReference}</span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!isOnline && !voucher && (
          <Alert variant="warning">
            <WifiOff className="h-4 w-4" />
            <AlertDescription>
              You are offline. Reconnect to the internet to securely retrieve your voucher
              credentials.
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
                <p className="font-semibold text-navy">
                  Protected voucher credential{displayQuantity > 1 ? 's' : ''}
                </p>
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
                  {displayQuantity > 1 ? `Reveal ${displayQuantity} vouchers` : 'Reveal voucher'}
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-navy">
                  {resolvedVouchers.length > 1
                    ? `INTECU Portal Login Credentials (${resolvedVouchers.length} Vouchers)`
                    : 'INTECU Portal Login Credentials'}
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

              <div className="space-y-3">
                {resolvedVouchers.map((item, idx) => {
                  const userCopyKey = `${item.purchaseId}:username:${idx}`
                  const passCopyKey = `${item.purchaseId}:password:${idx}`
                  return (
                    <div
                      key={`${item.purchaseId}-${idx}`}
                      className={
                        resolvedVouchers.length > 1
                          ? 'space-y-3 rounded-md border border-blue-200/80 bg-white/80 p-3.5'
                          : 'space-y-3.5'
                      }
                    >
                      {resolvedVouchers.length > 1 && (
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-primary">
                            Voucher {idx + 1} of {resolvedVouchers.length}
                          </span>
                        </div>
                      )}

                      {/* Username Row */}
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Username
                        </span>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <code className="break-all rounded bg-white px-3 py-2 font-mono text-base font-semibold tracking-wide text-navy ring-1 ring-border">
                            {showPlaintext ? item.username : maskVoucherCode(item.username)}
                          </code>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleCopy(item.username, userCopyKey)}
                            className="shrink-0 sm:min-w-[144px]"
                          >
                            {copiedKey === userCopyKey ? (
                              <>
                                <Check className="h-4 w-4" />
                                Username copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4" />
                                Copy code
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* Password Row */}
                      <div className="space-y-1.5 border-t border-blue-200/70 pt-3">
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Password
                        </span>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <code className="break-all rounded bg-white px-3 py-2 font-mono text-base font-semibold tracking-wide text-navy ring-1 ring-border">
                            {showPlaintext ? item.password : '••••••••'}
                          </code>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleCopy(item.password, passCopyKey)}
                            className="shrink-0 sm:min-w-[144px]"
                          >
                            {copiedKey === passCopyKey ? (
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
                  )
                })}
              </div>
            </div>

            {/* Offline Download Actions */}
            <div className="space-y-2.5 rounded-lg border border-border bg-surface-subtle/60 p-3.5">
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <Download className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p>
                  <strong className="font-semibold text-navy">Save for offline use:</strong> Save
                  your voucher now so you can access it even when offline.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  disabled={downloadingPng}
                  onClick={() => void handleDownloadPng()}
                >
                  {downloadingPng ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating PNG...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-4 w-4" />
                      Download Voucher Card (PNG)
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadTxt}
                  className="bg-white"
                >
                  <FileText className="h-4 w-4" />
                  Download TXT
                </Button>
              </div>
              {downloadError && (
                <p className="text-xs font-medium text-destructive">{downloadError}</p>
              )}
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
