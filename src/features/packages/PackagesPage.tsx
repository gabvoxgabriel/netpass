import { Link } from 'react-router-dom'
import { ArrowRight, Mail } from 'lucide-react'
import { GmailDeskActions, GmailDeskPostSendTip } from '@/components/GmailDeskActions'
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

      {/* Streamlined Gmail Automated Desk Strip */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3.5 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200/80 bg-[#F8FAFC] text-[#2563EB]">
              <Mail className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F172A]">
                No account? Order via Gmail in 60 seconds
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Send <span className="font-semibold text-[#0F172A]">&ldquo;Hi&rdquo;</span> and
                reply{' '}
                <code className="font-mono font-semibold text-[#0F172A]">1T</code>,{' '}
                <code className="font-mono font-semibold text-[#0F172A]">2T</code>, or{' '}
                <code className="font-mono font-semibold text-[#0F172A]">3T</code>.{' '}
                <Link
                  to="/how-it-works#gmail-ordering"
                  className="inline-flex items-center gap-0.5 font-semibold text-[#2563EB] underline-offset-4 hover:underline"
                >
                  Reply codes
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </p>
            </div>
          </div>

          <GmailDeskActions compact className="shrink-0" />
        </div>

        <div className="border-t border-slate-200/80 bg-[#F8FAFC] px-5 py-3">
          <GmailDeskPostSendTip variant="inline" />
        </div>
      </div>
    </div>
  )
}
