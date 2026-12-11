import { Link } from 'react-router-dom'
import { CheckCircle2, Lock, RefreshCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useOnlineStatus } from './usePwa'

export function OfflineFallbackPage() {
  const isOnline = useOnlineStatus()

  return (
    <div className="container max-w-2xl py-12 sm:py-16">
      <Card>
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <WifiOff className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl">
            {isOnline ? 'Connection restored' : 'You are currently offline'}
          </CardTitle>
          <p className="text-sm leading-relaxed text-muted-foreground">
            NETPASS caches static app pages so you can still view guides and navigation offline,
            while keeping all sensitive account and voucher operations strictly online for your
            security.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface-subtle/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-navy">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                Available offline
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                <li>• Browsing cached NETPASS shell pages</li>
                <li>• Reading How It Works &amp; INTECU Wi-Fi login steps</li>
                <li>• Viewing support and FAQ guidance</li>
              </ul>
            </div>

            <div className="rounded-lg border border-border bg-surface-subtle/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-navy">
                <Lock className="h-4 w-4 text-primary" />
                Requires internet connection
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                <li>• Signing in or creating a student account</li>
                <li>• Authoritative pricing checks &amp; purchasing vouchers</li>
                <li>• Verifying payment status &amp; retrieving voucher codes</li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              Retry connection
            </Button>
            <Button asChild variant="outline">
              <Link to="/">Back to Homepage</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/how-it-works">How it works</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
