import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Clock,
  HelpCircle,
  Lock,
  MapPin,
  RefreshCw,
  Ticket,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const FAQS = [
  {
    q: 'How do I retrieve a voucher I bought earlier?',
    a: 'Sign in to your NETPASS account and open My Vouchers (or click the purchase in your Dashboard). Click "Reveal voucher" to fetch your owned code securely from the server and copy it to your clipboard.',
  },
  {
    q: 'Why does NETPASS store vouchers in my account instead of sending them externally?',
    a: 'Keeping vouchers inside your authenticated NETPASS account protects your code from interception and guarantees you always have one reliable place to retrieve past purchases.',
  },
  {
    q: 'My payment status says "Pending" or "Verifying Payment". What should I do?',
    a: 'Wait a few moments and click "Refresh status" on the payment status page or inside your Purchase Details. NETPASS waits for authoritative backend/gateway confirmation before marking an order paid.',
  },
  {
    q: 'What does "Fulfilment Exception" mean?',
    a: 'It means your payment was recorded, but automatic voucher assignment could not complete immediately (for example, temporary stock depletion). Do not pay twice—note your payment reference and contact the campus support desk so operations can resolve or refund your order.',
  },
  {
    q: 'Why can’t I buy or reveal vouchers while offline?',
    a: 'To protect your account and prevent stale pricing or leaked voucher credentials, NETPASS never caches sessions, purchase records, usernames, or voucher passwords offline. Reconnect to campus Wi-Fi or mobile data to complete checkout or view credentials.',
  },
]

export function SupportPage() {
  return (
    <div className="container space-y-8 py-10 sm:py-12">
      <PageHeader
        title="Support & Frequently Asked Questions"
        description="Answers on purchasing vouchers, verifying payment status, and resolving fulfilment issues."
        actions={
          <Button asChild variant="outline">
            <Link to="/app/vouchers">
              <Ticket className="h-4 w-4" />
              Open My Vouchers
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {FAQS.map((item) => (
            <Card key={item.q}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-start gap-2.5 text-base">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{item.q}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="pl-6.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Campus Support Desk</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>INTECU Building, Computer Centre Annex, Obafemi Awolowo University</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>Monday – Friday, 8:00 AM – 4:00 PM WAT</span>
              </div>
              <div className="rounded-md bg-surface-subtle p-3 text-xs leading-relaxed">
                Always bring your <strong className="text-navy">Purchase Reference</strong> (found
                under Dashboard or Purchase Details) when reporting a payment or fulfilment issue.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick Troubleshooting</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
              <div className="flex items-start gap-2">
                <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>Stuck on Pending? Open the purchase detail page and refresh status.</span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>Fulfilment Exception? Avoid paying again; share your reference with support.</span>
              </div>
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy" />
                <span>Never share your voucher username or password, or screenshot your credentials publicly.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
