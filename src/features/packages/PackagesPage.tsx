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
    </div>
  )
}
