import { Link } from 'react-router-dom'
import { ArrowRight, Mail } from 'lucide-react'
import {
  GMAIL_DESK_EMAIL,
  GmailDeskActions,
} from '@/components/GmailDeskActions'
import { PageHeader } from '@/components/PageHeader'
import { PackageGrid } from './PackageGrid'

export function PackagesPage() {
  return (
    <div className="container space-y-6 py-10 sm:py-12">
      <PageHeader
        title="OAU INTECU Internet Packages"
        description="Choose a time-based pass below for straight, uninterrupted campus Wi-Fi access with no data cap. You will be asked to sign in before checkout so your voucher is securely saved to your NETPASS account."
      />

      <PackageGrid />

      {/* Compact Gmail Automated Desk Banner */}
      <div className="rounded-xl border border-blue-200/80 bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-navy">
                Prefer ordering without a web account? Order directly in Gmail
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Send <strong className="font-semibold text-navy">&ldquo;Hi&rdquo;</strong> to{' '}
                <span className="break-all font-mono font-semibold text-navy">
                  {GMAIL_DESK_EMAIL}
                </span>{' '}
                and reply with any package code:{' '}
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  1T/1L
                </code>{' '}
                (4-Hour),{' '}
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  2T/2L
                </code>{' '}
                (14-Day), or{' '}
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  3T/3L
                </code>{' '}
                (1-Month).{' '}
                <Link
                  to="/how-it-works#gmail-ordering"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  View Gmail guide
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </p>
            </div>
          </div>

          <GmailDeskActions compact className="shrink-0" />
        </div>
      </div>
    </div>
  )
}
