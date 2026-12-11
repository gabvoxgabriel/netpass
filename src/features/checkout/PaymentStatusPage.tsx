import { useLocation, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { checkoutService } from '@/services'
import { PaymentStatusPanel } from './PaymentStatusPanel'

export function PaymentStatusPage() {
  const { purchaseId = '' } = useParams<{ purchaseId: string }>()
  const location = useLocation()
  const gatewayMessage = (location.state as { gatewayMessage?: string } | null)?.gatewayMessage

  const {
    data: purchase,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['checkout', 'status', purchaseId],
    queryFn: () => checkoutService.getPaymentStatus(purchaseId),
    enabled: Boolean(purchaseId),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  return (
    <div className="container max-w-3xl space-y-6 py-8 sm:py-12">
      <PageHeader
        title="Payment Verification"
        description="Authoritative order status returned directly from the NETPASS backend."
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-56 w-full rounded-lg" />
        </div>
      ) : isError || !purchase ? (
        <ErrorStateCard
          title="Could not verify payment status"
          error={error}
          fallbackMessage="Unable to fetch the authoritative order status from the server."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Dashboard',
            to: '/app/dashboard',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (
        <PaymentStatusPanel
          purchase={purchase}
          isRefreshing={isFetching}
          onRefresh={() => void refetch()}
          gatewayMessage={gatewayMessage}
        />
      )}
    </div>
  )
}
