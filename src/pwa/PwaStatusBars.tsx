import { Download, RefreshCw, WifiOff, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { usePwaControls } from './usePwa'

/**
 * Global non-intrusive bars for:
 * 1. Offline status (explicitly explaining cached shell browsing vs online-only checkout & voucher retrieval)
 * 2. Service worker update prompt (refresh cleanly to latest app shell)
 * 3. Install affordance where supported by the browser
 */
export function PwaStatusBars() {
  const {
    isOnline,
    canInstall,
    triggerInstall,
    dismissInstall,
    needRefresh,
    applyUpdate,
    dismissUpdate,
    canShowIOSInstall,
    dismissManualInstall,
  } = usePwaControls()

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 sm:text-sm"
        >
          <div className="container flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                You are offline. Cached NETPASS pages remain readable, but purchasing, payment
                verification, and voucher retrieval require an active internet connection.
              </span>
            </div>
            <Link
              to="/offline"
              className="font-semibold text-amber-900 underline underline-offset-2"
            >
              Offline details
            </Link>
          </div>
        </div>
      )}

      {needRefresh && (
        <div
          role="status"
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-50 w-[calc(100%-2rem)] max-w-sm rounded-lg border border-border bg-white p-4 shadow-lg lg:bottom-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-navy">Update available</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                A newer version of NETPASS is ready. Reload to apply the latest improvements.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissUpdate}
              aria-label="Dismiss update notice"
              className="rounded p-1 text-muted-foreground hover:bg-surface-subtle hover:text-navy"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={dismissUpdate}>
              Later
            </Button>
            <Button size="sm" onClick={applyUpdate}>
              <RefreshCw className="h-3.5 w-3.5" />
              Reload now
            </Button>
          </div>
        </div>
      )}

      {canInstall && !needRefresh && (
        <div className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 w-[calc(100%-2rem)] max-w-sm rounded-lg border border-border bg-white p-4 shadow-lg lg:bottom-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-navy">Install NETPASS</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Add NETPASS to your home screen for quick access to INTECU internet packages and
                your vouchers.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissInstall}
              aria-label="Dismiss install prompt"
              className="rounded p-1 text-muted-foreground hover:bg-surface-subtle hover:text-navy"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={dismissInstall}>
              Not now
            </Button>
            <Button size="sm" onClick={() => void triggerInstall()}>
              <Download className="h-3.5 w-3.5" />
              Install app
            </Button>
          </div>
        </div>
      )}

      {canShowIOSInstall && !needRefresh && (
        <div className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 mx-auto max-w-sm rounded-lg border border-border bg-white p-4 shadow-lg lg:bottom-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-navy">Add NETPASS to Home Screen</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Open the browser share menu, then choose “Add to Home Screen”.
            </p>
          </div>
          <div className="mt-3 flex justify-end">
            <Button size="sm" variant="ghost" onClick={dismissManualInstall}>
              Not now
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
