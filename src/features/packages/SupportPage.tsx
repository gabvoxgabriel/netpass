import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Clock,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  Ticket,
} from 'lucide-react'
import {
  GmailDeskActions,
  GmailDeskEmailLink,
} from '@/components/GmailDeskActions'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const FAQS = [
  {
    id: 'gmail-order',
    q: (
      <>
        How do I order OAU INTECU vouchers via Gmail (
        <GmailDeskEmailLink className="break-all font-mono text-primary underline-offset-4 hover:underline" />
        )?
      </>
    ),
    a: (
      <>
        Send &ldquo;Hi&rdquo; to{' '}
        <GmailDeskEmailLink className="break-all font-mono font-semibold text-primary underline-offset-4 hover:underline" />{' '}
        to get the live package menu and real-time voucher stock counts. Then reply in the same
        email thread with a 2-letter code: 1T or 1L (4-Hour Campus Pass), 2T or 2L (14-Day Student
        Pass), or 3T or 3L (1-Month Scholar Pass) — where T is Virtual Bank Transfer and L is
        Card/USSD checkout link. You can also order in bulk up to 10 vouchers (e.g. 2T x3).
      </>
    ),
  },
  {
    id: 'gmail-password',
    q: 'Where do I find my voucher password for Gmail orders?',
    a: 'For screen privacy, the voucher password is masked inside the email body. Open the attached official NETPASS PDF Receipt in the same email thread to view both your full INTECU Username and Password.',
  },
  {
    id: 'gmail-spam',
    q: 'What should I do if the Gmail automated reply lands in Spam or Junk?',
    a: (
      <>
        If your first reply from{' '}
        <GmailDeskEmailLink className="break-all font-mono font-semibold text-primary underline-offset-4 hover:underline" />{' '}
        does not appear in your Inbox within 1 minute, open your Spam or Junk folder, locate the
        message, and tap &ldquo;Report not spam&rdquo; (or &ldquo;Not spam&rdquo;). Future menus,
        payment instructions, and PDF receipts will then arrive directly in your Inbox.
      </>
    ),
  },
  {
    id: 'retrieve-voucher',
    q: 'How do I retrieve a voucher I bought earlier on the web portal?',
    a: 'Sign in to your NETPASS account and open My Vouchers (or click the purchase in your Dashboard). Click "Reveal voucher" to fetch your owned code securely from the server and copy it to your clipboard.',
  },
  {
    id: 'account-storage',
    q: 'Why does the web portal store vouchers in my account instead of showing them publicly?',
    a: 'Keeping web portal vouchers inside your authenticated NETPASS account protects your credentials from interception and guarantees you always have one reliable place to retrieve past purchases. If you order via Gmail instead, credentials are delivered privately inside an attached PDF receipt.',
  },
  {
    id: 'pending-payment',
    q: 'My payment status says "Pending" or "Verifying Payment". What should I do?',
    a: 'Wait a few moments and click "Refresh status" on the payment status page or inside your Purchase Details. NETPASS waits for authoritative backend/gateway confirmation before marking an order paid.',
  },
  {
    id: 'fulfilment-exception',
    q: 'What does "Fulfilment Exception" mean?',
    a: 'It means your payment was recorded, but automatic voucher assignment could not complete immediately (for example, temporary stock depletion). Do not pay twice—note your payment reference and contact the campus support desk so operations can resolve or refund your order.',
  },
  {
    id: 'offline-usage',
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
            <Card key={item.id}>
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
          <Card className="border-blue-200/80">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4 text-primary" />
                Automated Order &amp; Support Desk
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p className="text-xs leading-relaxed">
                Order vouchers 24/7 via Gmail without a web account or check live package stock by
                sending <strong className="font-semibold text-navy">&ldquo;Hi&rdquo;</strong> to:
              </p>
              <GmailDeskEmailLink className="block break-all rounded-md border border-border bg-surface-subtle px-3 py-2 font-mono text-xs font-semibold text-navy transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-primary" />
              <GmailDeskActions compact />
            </CardContent>
          </Card>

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
