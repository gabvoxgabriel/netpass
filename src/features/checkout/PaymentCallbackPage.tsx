import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { checkoutService } from '@/services'
import { PaymentStatusPanel } from './PaymentStatusPanel'

/**
 * Payment gateway redirect handler (`/checkout/callback?reference=...`).
 * SECURITY RULE: Never treats redirect query params (e.g. `?status=success`) as proof of payment.
 * Extracts only the transaction reference and queries the authoritative backend status.
 */
export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams()
  const reference = searchParams.get('reference') || searchParams.get('trxref') || ''

  const {
    data: purchase,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['checkout', 'verify-reference', reference],
    queryFn: () => checkoutService.verifyByReference(reference),
    enabled: Boolean(reference),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  return (
    <div className="container max-w-3xl space-y-6 py-8 sm:py-12">
      <PageHeader
        title="Verifying Gateway Return"
        description="We verify every payment directly with the NETPASS backend regardless of redirect URL parameters."
      />

      <Alert variant="info">
        <ShieldCheck className="h-4 w-4" />
        <AlertDescription>
          Redirect URL parameters are never accepted as proof of payment. Status below is fetched
          authoritatively from our server.
        </AlertDescription>
      </Alert>

      {!reference ? (
        <ErrorStateCard
          title="Missing payment reference"
          message="No payment reference was provided in the return link. Check your recent purchases on your Student Dashboard."
          showTechnicalDetails={false}
          secondaryAction={{
            label: 'Go to Student Dashboard',
            to: '/app/dashboard',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-56 w-full rounded-lg" />
        </div>
      ) : isError || !purchase ? (
        <ErrorStateCard
          title="Could not verify payment reference"
          error={error}
          fallbackMessage="Unable to retrieve the payment status for this reference."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Go to Student Dashboard',
            to: '/app/dashboard',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (
        <PaymentStatusPanel
          purchase={purchase}
          isRefreshing={isFetching}
          onRefresh={() => void refetch()}
        />
      )}
    </div>
  )
}
