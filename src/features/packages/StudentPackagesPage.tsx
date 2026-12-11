import { PageHeader } from '@/components/PageHeader'
import { PackageGrid } from './PackageGrid'

export function StudentPackagesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Available Packages"
        description="Select a time-based OAU INTECU voucher pass for straight, uninterrupted internet access and proceed directly to verified checkout."
      />

      <PackageGrid ctaLabel="Proceed to checkout" />
    </div>
  )
}
