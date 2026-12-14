import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Globe,
  Layers,
  Lock,
  Mail,
  MessageSquareReply,
  Send,
  ShieldCheck,
  UserCheck,
  Wifi,
} from 'lucide-react'
import {
  GmailDeskActions,
  GmailDeskEmailLink,
} from '@/components/GmailDeskActions'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const PURCHASE_STEPS = [
  {
    icon: UserCheck,
    title: '1. Sign in to your student account',
    body: 'Register or log in before starting checkout. Linking purchases to your account guarantees that only you can retrieve your assigned voucher codes.',
  },
  {
    icon: Wifi,
    title: '2. Choose an active INTECU package',
    body: 'Browse active 4 Hours, 14 Days, and 1 Month passes for straight, uninterrupted campus internet access. When you open checkout, NETPASS re-fetches the authoritative package price directly from the backend.',
  },
  {
    icon: CreditCard,
    title: '3. Complete hosted payment & verification',
    body: 'Pay using the supported gateway session created by our server. After payment, NETPASS checks authoritative backend confirmation—never trusting redirect parameters alone.',
  },
  {
    icon: Copy,
    title: '4. Reveal, copy, and connect',
    body: 'Once confirmed, retrieve your voucher securely inside My Vouchers or on the purchase detail page, copy the code with one click, and log in on the OAU INTECU Wi-Fi portal.',
  },
]

const GMAIL_STEPS = [
  {
    id: 'gmail-step-1',
    icon: Send,
    title: (
      <>
        1. Send &ldquo;Hi&rdquo; to{' '}
        <GmailDeskEmailLink className="break-all font-mono text-primary underline-offset-4 hover:underline" />
      </>
    ),
    body: 'Start a fresh email with "Hi" in the subject or body. The automated desk replies within seconds with the live package menu, current prices, and real-time voucher stock counts.',
  },
  {
    id: 'gmail-step-2',
    icon: MessageSquareReply,
    title: '2. Reply with a 2-letter code in the same thread',
    body: 'Pick your preferred plan and payment method (e.g. 1T, 2L, 3T) and reply directly inside the same email thread. Need more than one voucher? Add a quantity like 2T x3 (up to 10 vouchers per order).',
  },
  {
    id: 'gmail-step-3',
    icon: FileText,
    title: '3. Pay & receive your official PDF receipt',
    body: 'Complete payment via the generated virtual bank transfer account or Novac Card/USSD checkout link. Once confirmed, your INTECU Username and official NETPASS PDF Receipt arrive automatically in the same thread.',
  },
]

const GMAIL_CODES = [
  {
    packageName: '4-Hour Campus Pass',
    transferCode: '1T',
    cardUssdCode: '1L',
    bulkExample: '1T x2',
  },
  {
    packageName: '14-Day Student Pass',
    transferCode: '2T',
    cardUssdCode: '2L',
    bulkExample: '2T x3',
  },
  {
    packageName: '1-Month Scholar Pass',
    transferCode: '3T',
    cardUssdCode: '3L',
    bulkExample: '3L x2',
  },
]

const CAPTIVE_PORTAL_STEPS = [
  'Enable Wi-Fi on your phone or laptop and connect to the OAU INTECU campus hotspot.',
  'Open any browser tab; the INTECU captive login screen will appear automatically.',
  'Enter the username and password from your NETPASS account (or from your attached NETPASS PDF Receipt if ordered via Gmail).',
  'Submit to start your internet session. Web orders stay saved in NETPASS, and Gmail receipts remain in your inbox.',
]

export function HowItWorksPage() {
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return
    const targetId = location.hash.replace('#', '')
    const el = document.getElementById(targetId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash])

  return (
    <div className="container space-y-10 py-10 sm:py-12">
      <PageHeader
        title="How NETPASS works"
        description="Two fast, verified ways to buy OAU INTECU internet access vouchers: via your Web Portal account or directly through the NETPASS Gmail Automated Desk."
        actions={
          <Button asChild>
            <Link to="/packages">
              Browse packages
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {/* Option 1: Order via Web Portal */}
      <section aria-labelledby="web-portal-heading" className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">
              <Globe className="h-3.5 w-3.5" />
              Option 1
            </div>
            <h2
              id="web-portal-heading"
              className="mt-2 text-xl font-bold tracking-tight text-navy sm:text-2xl"
            >
              Option 1: Order via Web Portal
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Best if you want every purchased voucher saved inside your online student dashboard
              for one-tap retrieval anytime.
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {PURCHASE_STEPS.map((step) => {
            const Icon = step.icon
            return (
              <Card key={step.title}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-base">{step.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Option 2: Instant Order via Gmail */}
      <section
        id="gmail-ordering"
        aria-labelledby="gmail-ordering-heading"
        className="scroll-mt-20 space-y-5"
      >
        <div className="rounded-xl border border-blue-200/80 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">
                <Mail className="h-3.5 w-3.5" />
                Option 2 • No Account Needed
              </div>
              <h2
                id="gmail-ordering-heading"
                className="mt-2.5 text-xl font-bold tracking-tight text-navy sm:text-2xl"
              >
                Option 2: Instant Order via Gmail (
                <GmailDeskEmailLink className="break-all text-primary underline-offset-4 hover:underline" />
                )
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Purchase OAU INTECU vouchers straight from your Gmail app without creating or
                signing into a web account. Everything happens automatically inside a single email
                thread.
              </p>
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-subtle/70 p-4 lg:min-w-[290px] lg:shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  NETPASS Gmail Automated Desk
                </p>
                <GmailDeskEmailLink className="mt-0.5 inline-block break-all font-mono text-sm font-semibold text-navy underline-offset-4 transition-colors hover:text-primary hover:underline" />
              </div>
              <GmailDeskActions compact />
            </div>
          </div>

          {/* 3 Gmail Steps */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {GMAIL_STEPS.map((step) => {
              const Icon = step.icon
              return (
                <div
                  key={step.id}
                  className="rounded-lg border border-border bg-surface-subtle/40 p-4"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-navy">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {step.body}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Gmail Reply Codes Reference Table / Mobile Grid */}
          <div className="mt-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-base font-semibold text-navy">Gmail Reply Code Reference</h3>
              <p className="text-xs text-muted-foreground">
                <strong className="font-semibold text-navy">T</strong> = Bank Transfer •{' '}
                <strong className="font-semibold text-navy">L</strong> = Card / USSD (Novac Link)
              </p>
            </div>

            {/* Desktop Table (sm+) */}
            <div className="mt-3 hidden overflow-hidden rounded-lg border border-border sm:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-surface-subtle text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Bank Transfer (T)</th>
                    <th className="px-4 py-3">Card / USSD (L)</th>
                    <th className="px-4 py-3">Bulk Example (Up to 10)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {GMAIL_CODES.map((row) => (
                    <tr key={row.packageName}>
                      <td className="px-4 py-3 font-medium text-navy">{row.packageName}</td>
                      <td className="px-4 py-3">
                        <code className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                          {row.transferCode}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <code className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                          {row.cardUssdCode}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <code className="rounded border border-border bg-surface-subtle px-2 py-0.5 font-mono text-xs font-semibold text-navy">
                          {row.bulkExample}
                        </code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Grid (< sm) */}
            <div className="mt-3 grid gap-3 sm:hidden">
              {GMAIL_CODES.map((row) => (
                <div
                  key={row.packageName}
                  className="rounded-lg border border-border bg-white p-3.5"
                >
                  <p className="text-sm font-semibold text-navy">{row.packageName}</p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-md border border-border bg-surface-subtle/60 p-2">
                      <p className="text-[10px] font-medium uppercase text-muted-foreground">
                        Transfer
                      </p>
                      <code className="mt-1 inline-block font-mono text-xs font-bold text-primary">
                        {row.transferCode}
                      </code>
                    </div>
                    <div className="rounded-md border border-border bg-surface-subtle/60 p-2">
                      <p className="text-[10px] font-medium uppercase text-muted-foreground">
                        Card/USSD
                      </p>
                      <code className="mt-1 inline-block font-mono text-xs font-bold text-primary">
                        {row.cardUssdCode}
                      </code>
                    </div>
                    <div className="rounded-md border border-border bg-surface-subtle/60 p-2">
                      <p className="text-[10px] font-medium uppercase text-muted-foreground">
                        Bulk
                      </p>
                      <code className="mt-1 inline-block font-mono text-xs font-bold text-navy">
                        {row.bulkExample}
                      </code>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Bulk Quantity Note */}
            <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-border bg-surface-subtle/70 p-3.5 text-xs leading-relaxed text-muted-foreground">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                <strong className="font-semibold text-navy">Bulk orders:</strong> Append{' '}
                <code className="rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  x2
                </code>{' '}
                through{' '}
                <code className="rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  x10
                </code>{' '}
                to any code (for example,{' '}
                <code className="rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  2T x3
                </code>{' '}
                for three 14-Day Student Passes via Bank Transfer) to receive all vouchers together
                in one payment and PDF receipt.
              </span>
            </div>
          </div>

          {/* Privacy & Spam Notes */}
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            <div className="flex items-start gap-3 rounded-lg border border-blue-200/80 bg-blue-50/60 p-3.5 text-xs leading-relaxed text-slate-700">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-navy">Password Privacy in Email</p>
                <p className="mt-1">
                  To protect your voucher from shoulder-surfing on public screens, your password is{' '}
                  <strong className="font-semibold text-navy">masked in the email body</strong> and
                  shown in full alongside your Username inside the attached official{' '}
                  <strong className="font-semibold text-navy">NETPASS PDF Receipt</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/90 p-3.5 text-xs leading-relaxed text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold text-red-950">Didn&rsquo;t see a reply within 1 minute?</p>
                <p className="mt-1">
                  Check your Gmail <strong className="font-semibold">Spam / Junk</strong> folder and
                  tap <strong className="font-semibold">Report not spam</strong>. Doing this once
                  ensures all menus, payment details, and PDF receipts land straight in your Inbox.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Captive Portal Usage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Using your voucher on OAU INTECU Wi-Fi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {CAPTIVE_PORTAL_STEPS.map((line, index) => (
            <div key={line} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-semibold text-white">
                {index + 1}
              </span>
              <p className="pt-0.5 text-sm text-foreground">{line}</p>
            </div>
          ))}
          <div className="mt-4 flex items-center gap-2 rounded-md bg-surface-subtle p-3 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Tip: You can install NETPASS to your home screen as a PWA for quick access. Browsing
              this guide works offline; checkout and voucher retrieval require internet access.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
