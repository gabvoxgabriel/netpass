import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Mail,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import {
  GmailDeskActions,
  GmailDeskEmailLink,
  GmailDeskPostSendTip,
} from '@/components/GmailDeskActions'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PackageGrid } from './PackageGrid'

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Secure checkout',
    description:
      'Prices are verified directly with the server at checkout and payments are confirmed via authoritative backend verification.',
  },
  {
    icon: Zap,
    title: 'Instant voucher delivery',
    description:
      'As soon as your payment is confirmed, your assigned INTECU voucher is unlocked in your account with one-tap copy.',
  },
  {
    icon: BookmarkCheck,
    title: 'Saved to your account',
    description:
      'Never lose a paper slip again. Log back into NETPASS anytime to retrieve vouchers you previously purchased.',
  },
]

const HOW_STEPS = [
  {
    step: '01',
    title: 'Sign in or register',
    description:
      'Create your student account once so every voucher you purchase stays tied safely to your profile.',
  },
  {
    step: '02',
    title: 'Select an INTECU package',
    description:
      'Choose a 4 Hours, 14 Days, or 1 Month uninterrupted access pass, then confirm the live server-verified price at checkout.',
  },
  {
    step: '03',
    title: 'Complete verified payment',
    description:
      'Pay through the hosted payment gateway. NETPASS checks backend payment confirmation before issuing your voucher.',
  },
  {
    step: '04',
    title: 'Copy & connect on campus',
    description:
      'Reveal and copy your voucher username and password from My Vouchers, then sign in on the OAU INTECU Wi-Fi captive portal.',
  },
]

const GMAIL_STEPS = [
  {
    number: '1',
    title: 'Send "Hi"',
    detail: 'Receive live plans and real-time voucher stock counts.',
  },
  {
    number: '2',
    title: 'Reply with 1T / 2T / 3T',
    detail: 'T for Bank Transfer, L for Card/USSD, or bulk like 2T x3.',
  },
  {
    number: '3',
    title: 'Get voucher & PDF receipt',
    detail: 'Complete payment to unlock credentials in the same thread.',
  },
]

const GMAIL_CODE_CHIPS = [
  { code: '1T', label: '4h' },
  { code: '2T', label: '14d' },
  { code: '3T', label: '1mo' },
]

const FAQ_PREVIEW = [
  {
    question: 'Where do I find my voucher after paying?',
    answer:
      'For web portal orders, your voucher appears immediately on the confirmation screen and stays saved under My Vouchers. For Gmail orders, open or refresh your Gmail Inbox—your INTECU Username and official NETPASS PDF Receipt (containing both Username & Password) arrive automatically in the same conversation thread.',
  },
  {
    question: 'Do I need an account before buying a voucher?',
    answer: (
      <>
        Web portal checkout requires a student account so your vouchers stay saved online. Prefer no
        account? Send &ldquo;Hi&rdquo; to{' '}
        <GmailDeskEmailLink className="break-all font-mono font-semibold text-primary underline-offset-4 hover:underline" />{' '}
        to order directly via Gmail.
      </>
    ),
  },
  {
    question: 'What happens if my payment is still processing?',
    answer:
      'NETPASS shows the live backend status (Pending or Verifying Payment) and lets you refresh status safely. If a payment succeeds without immediate allocation, it is flagged for operations review.',
  },
]

export function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-border bg-white">
        <div className="container py-9 sm:py-12 lg:py-14">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-10">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">
                <KeyRound className="h-3.5 w-3.5" />
                OAU INTECU Internet Voucher Portal
              </div>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
                Buy OAU INTECU internet vouchers online, ready in your account.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Skip physical queues. Pick an active campus Wi-Fi plan, complete verified online
                checkout, and retrieve your purchased voucher credentials securely whenever you need them.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link to="/packages">
                    Browse packages
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/how-it-works">How it works</Link>
                </Button>
              </div>
            </div>

            <div className="flex w-full items-center justify-center lg:justify-end">
              <img
                src="/brand/netpass-full-logo.png"
                alt="NETPASS — OAU Internet Voucher"
                className="h-auto w-full max-w-[620px] object-contain"
                width="1536"
                height="768"
                fetchPriority="high"
              />
            </div>
          </div>

          {/* Trust Strip */}
          <div className="mt-8 grid gap-4 border-t border-border pt-6 sm:grid-cols-3 lg:mt-10 lg:pt-7">
            {TRUST_PILLARS.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-navy">{item.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Active Packages Section */}
      <section className="container py-12 sm:py-16">
        <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-navy">Available packages</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Time-based OAU INTECU voucher plans offering straight, uninterrupted campus Wi-Fi
              access with no data cap.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
            <Link to="/packages">
              View full catalog
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <PackageGrid limit={3} />

        {/* Gmail Automated Desk Split Card */}
        <div className="mx-auto mt-10 max-w-5xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="grid md:grid-cols-12">
            {/* Left Column: Value prop & smart compose controls */}
            <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  <Mail className="h-3 w-3 shrink-0" />
                  NO ACCOUNT NEEDED
                </span>

                <h3 className="mt-3.5 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                  Order via Gmail in 60 seconds
                </h3>

                <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
                  Buy OAU INTECU Wi-Fi vouchers straight from your inbox 24/7 with live stock
                  checks and an official PDF receipt—no web account required.
                </p>

                <GmailDeskActions compact className="mt-5" />
              </div>

              <div className="mt-5 pt-1">
                <Link
                  to="/how-it-works#gmail-ordering"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] transition-colors hover:text-[#1D4ED8] hover:underline underline-offset-4"
                >
                  View reply codes
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Column: Minimal 3-step list + compact code chips */}
            <div className="flex flex-col justify-between border-t border-slate-200/80 bg-slate-50/50 p-6 sm:p-8 md:col-span-5 md:border-l md:border-t-0">
              <ol className="space-y-4">
                {GMAIL_STEPS.map((item) => (
                  <li key={item.number} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-200/80 bg-white font-mono text-xs font-semibold text-[#2563EB] shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                      {item.number}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-semibold leading-snug text-[#0F172A]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-4">
                <div className="flex items-center gap-1.5">
                  {GMAIL_CODE_CHIPS.map((chip, idx) => (
                    <span key={chip.code} className="inline-flex items-center gap-1.5">
                      <code className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#0F172A]">
                        {chip.code}
                      </code>
                      {idx < GMAIL_CODE_CHIPS.length - 1 && (
                        <span aria-hidden="true" className="text-slate-300">
                          &bull;
                        </span>
                      )}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  4h / 14d / 1mo &middot; <span className="text-[#0F172A]">L</span> for Card/USSD
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200/80 bg-[#F8FAFC] px-6 py-3.5 sm:px-8">
            <GmailDeskPostSendTip variant="inline" />
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="border-y border-border bg-white">
        <div className="container py-12 sm:py-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-navy">How NETPASS works</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Four straightforward steps from account login to connecting on OAU campus Wi-Fi.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_STEPS.map((item) => (
              <Card key={item.step} className="bg-surface-subtle/40 shadow-none">
                <CardContent className="p-5">
                  <span className="font-mono text-xs font-semibold text-primary">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-navy">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Support / FAQ Preview */}
      <section className="container py-12 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <HelpCircle className="h-3.5 w-3.5" />
              Support &amp; FAQ
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy">
              Common student questions
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Need help with a pending payment or connecting to the INTECU Wi-Fi portal? Visit the
              support page for detailed guidance.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link to="/support">Go to Support &amp; FAQ</Link>
            </Button>
          </div>

          <div className="space-y-4 lg:col-span-8">
            {FAQ_PREVIEW.map((faq) => (
              <Card key={faq.question}>
                <CardContent className="p-5">
                  <h3 className="flex items-start gap-2.5 text-sm font-semibold text-navy">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{faq.question}</span>
                  </h3>
                  <p className="mt-2 pl-6.5 text-sm leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
