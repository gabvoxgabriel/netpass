import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Lock,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthContext'
import { formatNaira } from '@/lib/format'
import { createIdempotencyKey } from '@/lib/utils'
import { useOnlineStatus } from '@/pwa/usePwa'
import { checkoutService, packagesService } from '@/services'

const MIN_QUANTITY = 1
const MAX_QUANTITY = 10

export function CheckoutPage() {
  const { packageId = '' } = useParams<{ packageId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isOnline = useOnlineStatus()
  const [quantity, setQuantity] = useState(1)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  useEffect(() => {
    setQuantity(1)
    setCheckoutError(null)
  }, [packageId])

  // ALWAYS re-fetch authoritative package pricing from the backend on mount; never trust client state.
  const {
    data: pkg,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['packages', 'authoritative', packageId],
    queryFn: () => packagesService.getActivePackageById(packageId),
    enabled: Boolean(packageId),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  // Optional stock count lookup (returns only an integer count via RPC, never voucher codes).
  const { data: availableStock } = useQuery({
    queryKey: ['packages', 'stock-count', packageId],
    queryFn: () => packagesService.getAvailableStockCount(packageId),
    enabled: Boolean(packageId && pkg),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const hasKnownStock = typeof availableStock === 'number'
  const isOutOfStock = hasKnownStock && availableStock <= 0
  const maxQuantity = hasKnownStock
    ? Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, availableStock))
    : MAX_QUANTITY

  useEffect(() => {
    if (quantity > maxQuantity) {
      setQuantity(maxQuantity)
    }
  }, [maxQuantity, quantity])

  // Stable idempotency key per (packageId, quantity) so accidental double-clicks do not create
  // duplicate orders, while changing quantity cleanly produces a fresh checkout attempt.
  const idempotencyKey = useMemo(() => createIdempotencyKey('np_chk'), [packageId, quantity])

  const createCheckoutMutation = useMutation({
    mutationFn: () =>
      checkoutService.createCheckout({
        packageId,
        quantity,
        idempotencyKey,
      }),
    onSuccess: (response) => {
      setCheckoutError(null)
      // If the live backend returned an external hosted payment URL, redirect there.
      if (response.authorizationUrl) {
        window.location.assign(response.authorizationUrl)
        return
      }
      // Otherwise transition to the authoritative status verification screen (NEVER faking paid status).
      navigate(`/checkout/status/${response.purchaseId}`, {
        replace: true,
        state: { gatewayMessage: response.message },
      })
    },
    onError: (err) => {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to start checkout.')
    },
  })

  const unitPriceKobo = pkg?.priceKobo ?? 0
  const previewTotalKobo = unitPriceKobo * quantity

  const handleDecrement = () => {
    setCheckoutError(null)
    setQuantity((prev) => Math.max(MIN_QUANTITY, prev - 1))
  }

  const handleIncrement = () => {
    setCheckoutError(null)
    setQuantity((prev) => Math.min(maxQuantity, prev + 1))
  }

  return (
    <div className="container max-w-3xl space-y-6 py-8 sm:py-12">
      <div>
        <Link
          to="/app/packages"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-navy"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to packages
        </Link>
      </div>

      <PageHeader
        title="Checkout"
        description="Choose how many vouchers you need and review your server-verified summary before initiating payment."
      />

      {!isOnline && (
        <Alert variant="warning">
          <WifiOff className="h-4 w-4" />
          <AlertTitle>Internet connection required</AlertTitle>
          <AlertDescription>
            Live price verification and checkout require an active internet connection. Reconnect to
            continue.
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <Card>
          <CardHeader className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      ) : isError || !pkg ? (
        <ErrorStateCard
          title="Package unavailable"
          error={error}
          fallbackMessage="This voucher package could not be verified with the server."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to packages',
            to: '/app/packages',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-12">
          <Card className="md:col-span-7">
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default" className="gap-1.5">
                  <Clock className="h-3 w-3" />
                  {pkg.validityLabel}
                </Badge>
                <Badge variant="secondary" className="gap-1.5">
                  <Wifi className="h-3 w-3" />
                  {pkg.dataAllowanceLabel}
                </Badge>
                {hasKnownStock && (
                  <Badge variant={isOutOfStock ? 'destructive' : 'success'}>
                    {isOutOfStock
                      ? 'Out of stock'
                      : `${availableStock} voucher${availableStock === 1 ? '' : 's'} available`}
                  </Badge>
                )}
              </div>
              <CardTitle className="pt-2 text-xl">{pkg.name}</CardTitle>
              {pkg.description && (
                <p className="text-sm text-muted-foreground">{pkg.description}</p>
              )}
            </CardHeader>

            <CardContent className="space-y-5">
              <Separator />

              {/* Quantity Stepper */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface-subtle/60 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-navy">Voucher quantity</p>
                  <p className="text-xs text-muted-foreground">
                    Buy 1 to {maxQuantity} vouchers in a single checkout
                    {hasKnownStock && !isOutOfStock && availableStock < MAX_QUANTITY
                      ? ` (capped at available stock)`
                      : ''}
                    .
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-md border border-border bg-white p-1 shadow-xs">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label="Decrease quantity"
                    disabled={isOutOfStock || quantity <= MIN_QUANTITY || createCheckoutMutation.isPending}
                    onClick={handleDecrement}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span
                    aria-live="polite"
                    className="min-w-[2.5rem] text-center font-mono text-base font-bold tabular-nums text-navy"
                  >
                    {quantity}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label="Increase quantity"
                    disabled={isOutOfStock || quantity >= maxQuantity || createCheckoutMutation.isPending}
                    onClick={handleIncrement}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Unit Price</dt>
                  <dd className="tabular-nums font-semibold text-navy">
                    {formatNaira(pkg.priceKobo)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Access Type</dt>
                  <dd className="font-medium text-navy">Uninterrupted Access (No data cap)</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Duration</dt>
                  <dd className="font-medium text-navy">{pkg.validityLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Account</dt>
                  <dd className="truncate font-medium text-navy">{user?.fullName}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="truncate font-medium text-navy">{user?.email}</dd>
                </div>
                {user?.matricNumber && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted-foreground">Matric Number</dt>
                    <dd className="font-mono text-xs font-medium text-navy">
                      {user.matricNumber}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Voucher Delivery</dt>
                  <dd className="font-medium text-navy">Saved directly to your NETPASS account</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between md:col-span-5">
            <div>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Authoritative Total</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 rounded-lg bg-surface-subtle p-4">
                  <p className="text-xs font-medium text-muted-foreground">
                    Server-verified calculation
                  </p>
                  <p className="tabular-nums text-sm font-medium text-navy">
                    {formatNaira(unitPriceKobo)} × {quantity} ={' '}
                    <span className="font-bold">{formatNaira(previewTotalKobo)}</span>
                  </p>
                  <p className="tabular-nums text-3xl font-bold tracking-tight text-navy">
                    {formatNaira(previewTotalKobo)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Final total is computed server-side from authoritative package pricing when
                    creating your checkout session.
                  </p>
                </div>

                {isOutOfStock && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      No vouchers are currently in stock for this package. Please check back
                      shortly.
                    </AlertDescription>
                  </Alert>
                )}

                {checkoutError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{checkoutError}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>Payment status is verified strictly with the backend before delivery.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy" />
                    <span>
                      All {quantity} voucher{quantity > 1 ? 's are' : ' is'} atomically reserved
                      during checkout with request idempotency.
                    </span>
                  </div>
                </div>
              </CardContent>
            </div>

            <CardFooter className="flex flex-col gap-2 pt-2">
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={!isOnline || isOutOfStock || createCheckoutMutation.isPending}
                onClick={() => createCheckoutMutation.mutate()}
              >
                {createCheckoutMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting checkout...
                  </>
                ) : (
                  <>Continue to payment ({formatNaira(previewTotalKobo)})</>
                )}
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  )
}
