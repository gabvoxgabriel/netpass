import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  XCircle,
  Ban,
  PackageCheck,
  Lock,
} from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import type { PaymentStatus, UserRole, VoucherStockStatus } from '@/types'

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  {
    label: string
    variant: BadgeProps['variant']
    icon: typeof Clock
  }
> = {
  pending: { label: 'Pending Payment', variant: 'warning', icon: Clock },
  processing: { label: 'Verifying Payment', variant: 'info', icon: Loader2 },
  paid: { label: 'Paid', variant: 'success', icon: CheckCircle2 },
  failed: { label: 'Failed', variant: 'destructive', icon: XCircle },
  expired: { label: 'Expired', variant: 'secondary', icon: Clock },
  fulfilment_exception: {
    label: 'Fulfilment Exception',
    variant: 'destructive',
    icon: AlertTriangle,
  },
  refunded: { label: 'Refunded', variant: 'secondary', icon: RotateCcw },
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status]
  const Icon = meta.icon
  return (
    <Badge variant={meta.variant}>
      <Icon className={status === 'processing' ? 'h-3 w-3 animate-spin' : 'h-3 w-3'} />
      {meta.label}
    </Badge>
  )
}

const STOCK_STATUS_META: Record<
  VoucherStockStatus,
  {
    label: string
    variant: BadgeProps['variant']
    icon: typeof PackageCheck
  }
> = {
  available: { label: 'Available', variant: 'success', icon: PackageCheck },
  reserved: { label: 'Reserved', variant: 'warning', icon: Lock },
  sold: { label: 'Sold', variant: 'info', icon: CheckCircle2 },
  disabled: { label: 'Disabled', variant: 'secondary', icon: Ban },
}

export function VoucherStockBadge({ status }: { status: VoucherStockStatus }) {
  const meta = STOCK_STATUS_META[status]
  const Icon = meta.icon
  return (
    <Badge variant={meta.variant}>
      <Icon className="h-3 w-3" />
      {meta.label}
    </Badge>
  )
}

export function RoleBadge({ role }: { role: UserRole }) {
  if (role === 'owner') {
    return <Badge variant="navy">Owner</Badge>
  }
  if (role === 'admin') {
    return <Badge variant="default">Admin</Badge>
  }
  return <Badge variant="secondary">Student</Badge>
}
