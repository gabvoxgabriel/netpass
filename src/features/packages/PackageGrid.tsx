import { useQuery } from '@tanstack/react-query'
import { WifiOff } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { EmptyState } from '@/components/StateViews'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { packagesService } from '@/services'
import { PackageCard } from './PackageCard'

interface PackageGridProps {
  limit?: number
  ctaLabel?: string
}

export function PackageGrid({ limit, ctaLabel }: PackageGridProps) {
  const {
    data: packages,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['packages', 'active'],
    queryFn: () => packagesService.listActivePackages(),
  })

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {Array.from({ length: limit ?? 3 }).map((_, i) => (
          <Card key={i} className="flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex justify-between">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-6 w-3/4" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-8 w-28" />
            </CardContent>
            <CardFooter>
              <Skeleton className="h-10 w-full" />
            </CardFooter>
          </Card>
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorStateCard
        title="Could not load voucher packages"
        error={error}
        fallbackMessage="We couldn't load the OAU INTECU packages right now. Please try again shortly."
        onRetry={() => refetch()}
        isRetrying={isFetching}
      />
    )
  }

  const displayed = limit ? (packages ?? []).slice(0, limit) : (packages ?? [])

  if (displayed.length === 0) {
    return (
      <EmptyState
        icon={<WifiOff className="h-5 w-5" />}
        title="No active packages right now"
        description="INTECU internet packages are currently unavailable. Please check back shortly."
      />
    )
  }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      {displayed.map((pkg) => (
        <PackageCard key={pkg.id} pkg={pkg} ctaLabel={ctaLabel} />
      ))}
    </div>
  )
}
