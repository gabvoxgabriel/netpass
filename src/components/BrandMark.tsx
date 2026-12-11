import { cn } from '@/lib/utils'

interface BrandMarkProps {
  className?: string
  showSubtitle?: boolean
}

/**
 * Clean original NETPASS brand mark (no unauthorised OAU official logos or marks).
 */
export function BrandMark({ className, showSubtitle = false }: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src="/brand/netpass-n.png"
        alt=""
        aria-hidden="true"
        className="h-9 w-9 shrink-0 object-contain"
      />
      <span className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-tight text-navy">NETPASS</span>
        {showSubtitle && (
          <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            INTECU Voucher Portal
          </span>
        )}
      </span>
    </span>
  )
}
