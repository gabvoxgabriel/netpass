import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  CreditCard,
  ShieldCheck,
  UserCheck,
  Wifi,
} from 'lucide-react'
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

const CAPTIVE_PORTAL_STEPS = [
  'Enable Wi-Fi on your phone or laptop and connect to the OAU INTECU campus hotspot.',
  'Open any browser tab; the INTECU captive login screen will appear automatically.',
  'Enter the username and password copied from your NETPASS account.',
  'Submit to start your internet session. Your voucher record remains accessible in NETPASS.',
]

export function HowItWorksPage() {
  return (
    <div className="container space-y-8 py-10 sm:py-12">
      <PageHeader
        title="How NETPASS works"
        description="A transparent, account-secured workflow for buying and retrieving OAU INTECU internet access vouchers."
        actions={
          <Button asChild>
            <Link to="/packages">
              Browse packages
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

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
