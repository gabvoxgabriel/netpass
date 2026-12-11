import { Link } from 'react-router-dom'
import { ArrowRight, Clock, Wifi } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { formatNaira } from '@/lib/format'
import type { VoucherPackage } from '@/types'

interface PackageCardProps {
  pkg: VoucherPackage
  ctaLabel?: string
}

export function PackageCard({ pkg, ctaLabel = 'Buy voucher' }: PackageCardProps) {
  return (
    <Card className="flex h-full flex-col justify-between transition-shadow hover:shadow-card-hover">
      <div>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="default" className="gap-1.5">
              <Clock className="h-3 w-3" />
              {pkg.validityLabel}
            </Badge>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-100 bg-blue-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Wifi className="h-3 w-3" />
              {pkg.dataAllowanceLabel}
            </span>
          </div>
          <h3 className="pt-2.5 text-lg font-bold tracking-tight text-navy">{pkg.name}</h3>
        </CardHeader>
        <CardContent className="pb-4">
          <p className="text-sm leading-relaxed text-muted-foreground">{pkg.description}</p>
          <div className="mt-5 flex items-baseline gap-1.5 border-t border-border pt-4">
            <span className="tabular-nums text-2xl font-bold tracking-tight text-navy">
              {formatNaira(pkg.priceKobo)}
            </span>
            <span className="text-xs font-medium text-muted-foreground">/ voucher</span>
          </div>
        </CardContent>
      </div>
      <CardFooter>
        <Button asChild className="w-full">
          <Link to={`/checkout/${pkg.id}`}>
            {ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
