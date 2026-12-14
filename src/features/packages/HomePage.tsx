import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  FileText,
  HelpCircle,
  KeyRound,
  Mail,
  MessageSquareReply,
  Send,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import {
  GmailDeskActions,
  GmailDeskEmailLink,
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
    step: '01',
    icon: Send,
    title: 'Send "Hi" to get live stock',
    description: (
      <>
        Email &ldquo;Hi&rdquo; to{' '}
        <GmailDeskEmailLink className="break-all font-mono font-semibold text-primary underline-offset-4 hover:underline" />{' '}
        to receive the live package menu and real-time voucher stock counts.
      </>
    ),
  },
  {
    step: '02',
    icon: MessageSquareReply,
    title: 'Reply with a 2-letter code',
    description:
      'Reply in the same thread with 1T / 1L (4-Hour Campus Pass), 2T / 2L (14-Day Student Pass), or 3T / 3L (1-Month Scholar Pass). Use T for Bank Transfer, L for Card/USSD, or bulk like 2T x3 (up to 10).',
  },
  {
    step: '03',
    icon: FileText,
    title: 'Pay & receive PDF receipt',
    description:
      'Pay via virtual bank transfer or Novac checkout link and automatically receive your INTECU Username and official NETPASS PDF Receipt (with both Username & Password) in the same thread.',
  },
]

const FAQ_PREVIEW = [
  {
    question: 'Where do I find my voucher after paying?',
    answer:
      'For web portal orders, your voucher appears immediately on the confirmation screen and stays saved under My Vouchers. For Gmail orders, your INTECU Username and official NETPASS PDF Receipt (containing both Username & Password) arrive automatically in the same email thread.',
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

        {/* Gmail Automated Desk Card */}
        <Card className="mt-8 overflow-hidden border-blue-200/80 bg-white shadow-card">
          <CardContent className="p-5 sm:p-7 lg:p-8">
            <div className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  NETPASS Gmail Automated Desk
                </div>
                <h3 className="mt-3 text-xl font-bold tracking-tight text-navy sm:text-2xl">
                  Order Directly via Gmail (No Account Needed)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Buy OAU INTECU Wi-Fi vouchers straight from your Gmail inbox without creating a
                  web account. Automated replies run 24/7 with live stock checks and official PDF
                  receipts.
                </p>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle/70 p-4 lg:min-w-[300px] lg:shrink-0">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Official Automated Desk Address
                  </p>
                  <GmailDeskEmailLink className="mt-1 inline-block break-all font-mono text-sm font-semibold text-navy underline-offset-4 transition-colors hover:text-primary hover:underline sm:text-base" />
                </div>
                <GmailDeskActions compact />
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {GMAIL_STEPS.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.step}
                    className="rounded-lg border border-border bg-surface-subtle/50 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        STEP {item.step}
                      </span>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <h4 className="mt-2.5 text-sm font-semibold text-navy">{item.title}</h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                      {item.description}
                    </p>
                  </div>
                )
              })}
            </div>

            <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-navy">Quick codes:</span>
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  1T / 1L
                </code>
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  2T / 2L
                </code>
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                  3T / 3L
                </code>
                <span>
                  (<strong className="font-semibold text-navy">T</strong> = Bank Transfer,{' '}
                  <strong className="font-semibold text-navy">L</strong> = Card/USSD, bulk e.g.{' '}
                  <code className="rounded border border-border bg-surface-subtle px-1 py-0.5 font-mono text-[11px] font-semibold text-navy">
                    2T x3
                  </code>
                  )
                </span>
              </div>

              <Button asChild variant="link" size="sm" className="h-auto self-start p-0 sm:self-auto">
                <Link to="/how-it-works#gmail-ordering">
                  Full Gmail order guide
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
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
