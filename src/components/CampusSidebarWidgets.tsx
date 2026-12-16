import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  CheckCircle2,
  Download,
  Headphones,
  Map,
  MapPin,
  Smartphone,
  Wifi,
} from 'lucide-react'
import {
  GMAIL_DESK_EMAIL,
  GmailDeskEmailLink,
} from '@/components/GmailDeskActions'
import { NetworkSpeedWidget } from '@/components/NetworkSpeedWidget'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useOnlineStatus, usePwaInstall } from '@/pwa/usePwa'

export type CoverageModalView = 'coverage' | 'hotspots' | 'status' | null

const CAMPUS_HOTSPOTS = [
  { zone: 'Hezekiah Oluwasanmi Library', status: 'Strong indoor Wi-Fi coverage' },
  { zone: 'Computer Centre & INTECU Annex', status: 'High-density core access point' },
  { zone: 'White House, Spider & Amphitheatre', status: 'Active lecture-area hotspots' },
  { zone: 'Faculty Buildings (Tech, Science, Law, Admin)', status: 'Departmental Wi-Fi access' },
  {
    zone: 'Student Halls of Residence (Awolowo, Angola, Moremi, Fajuyi, ETF)',
    status: 'Campus residential coverage',
  },
]

export function IntecuNetworkStatusBadge({ className }: { className?: string }) {
  const isOnline = useOnlineStatus()

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        isOnline
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
          : 'bg-amber-50 text-amber-800 ring-amber-200/80',
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        {isOnline && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={cn(
            'relative inline-flex h-2 w-2 rounded-full',
            isOnline ? 'bg-emerald-500' : 'bg-amber-500',
          )}
        />
      </span>
      {isOnline ? 'INTECU Network Online' : 'Offline Mode'}
    </span>
  )
}

interface CampusSidebarWidgetsProps {
  navTabIndex?: number
  onNavigate?: () => void
  onOpenCoverageModal: (view: Exclude<CoverageModalView, null>) => void
}

export function CampusSidebarWidgets({
  navTabIndex = 0,
  onNavigate,
  onOpenCoverageModal,
}: CampusSidebarWidgetsProps) {
  const { isInstalled, promptInstall } = usePwaInstall()
  const [installHint, setInstallHint] = useState<string | null>(null)

  const handleInstallClick = async () => {
    const outcome = await promptInstall()
    if (outcome === 'accepted' || outcome === 'already_installed') {
      setInstallHint(null)
    } else if (outcome === 'manual_ios') {
      setInstallHint('Tap Share in Safari, then choose "Add to Home Screen".')
    } else if (outcome === 'manual_browser') {
      setInstallHint('Open your browser menu or address bar to install NETPASS.')
    }
  }

  return (
    <>
      {/* NETWORK & COVERAGE + Connection Speed Check */}
      <div className="space-y-2 border-t border-border/70 pt-3.5">
        <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Network &amp; Coverage
        </p>
        <div className="space-y-0.5">
          <button
            type="button"
            tabIndex={navTabIndex}
            onClick={() => {
              onNavigate?.()
              onOpenCoverageModal('coverage')
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-slate-600 transition-colors hover:bg-surface-subtle hover:text-navy"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Map className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">WiFi Coverage Map</span>
            </span>
          </button>

          <button
            type="button"
            tabIndex={navTabIndex}
            onClick={() => {
              onNavigate?.()
              onOpenCoverageModal('hotspots')
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-slate-600 transition-colors hover:bg-surface-subtle hover:text-navy"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Wifi className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">Hotspot Locations</span>
            </span>
          </button>

          <button
            type="button"
            tabIndex={navTabIndex}
            onClick={() => {
              onNavigate?.()
              onOpenCoverageModal('status')
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-slate-600 transition-colors hover:bg-surface-subtle hover:text-navy"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Activity className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate">Network Status</span>
            </span>
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
              100% Operational
            </span>
          </button>
        </div>

        {/* Compact Connection Speed Check Utility */}
        <NetworkSpeedWidget />
      </div>

      {/* PWA INSTALL WIDGET */}
      <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-navy">Install NETPASS App</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Add to home screen for instant access.
            </p>
          </div>
        </div>

        {isInstalled ? (
          <div className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            App Installed
          </div>
        ) : (
          <Button
            type="button"
            size="sm"
            tabIndex={navTabIndex}
            onClick={() => void handleInstallClick()}
            className="mt-2.5 h-8 w-full text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Install PWA
          </Button>
        )}

        {installHint && (
          <p className="mt-2 text-[11px] leading-snug text-primary">{installHint}</p>
        )}
      </div>

      {/* SUPPORT BANNER */}
      <Link
        to="/support"
        tabIndex={navTabIndex}
        onClick={onNavigate}
        className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 transition-colors hover:border-slate-300 hover:bg-slate-100/70"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-navy shadow-sm ring-1 ring-slate-200">
          <Headphones className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-navy">NETPASS Support</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {GMAIL_DESK_EMAIL}
          </p>
        </div>
      </Link>
    </>
  )
}

export function CampusCoverageDialog({
  modal,
  onClose,
}: {
  modal: CoverageModalView
  onClose: () => void
}) {
  return (
    <Dialog open={modal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {modal === 'status' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-emerald-600" />
                INTECU Network Status
              </DialogTitle>
              <DialogDescription>
                Operational summary for OAU INTECU campus Wi-Fi hotspots and voucher redemption.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <span className="font-semibold text-emerald-900">Captive Portal &amp; Access</span>
                <Badge variant="success">100% Operational</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle/60 px-3.5 py-2.5">
                <span className="font-medium text-navy">Voucher Delivery Portal</span>
                <Badge variant="success">Active</Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                If you experience trouble signing in at a hotspot, confirm you are connected to the
                official OAU INTECU Wi-Fi SSID and visit{' '}
                <Link
                  to="/support"
                  onClick={onClose}
                  className="font-medium text-primary hover:underline"
                >
                  Support &amp; FAQ
                </Link>{' '}
                or email NETPASS Support at{' '}
                <GmailDeskEmailLink className="break-all font-mono font-medium text-primary hover:underline" />
                .
              </p>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {modal === 'coverage' ? (
                  <Map className="h-5 w-5 text-primary" />
                ) : (
                  <Wifi className="h-5 w-5 text-primary" />
                )}
                {modal === 'coverage' ? 'OAU WiFi Coverage Map' : 'INTECU Hotspot Locations'}
              </DialogTitle>
              <DialogDescription>
                Straight-access NETPASS vouchers work across active OAU INTECU campus Wi-Fi zones.
              </DialogDescription>
            </DialogHeader>
            <ul className="space-y-2.5 text-sm">
              {CAMPUS_HOTSPOTS.map((spot) => (
                <li
                  key={spot.zone}
                  className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-subtle/50 p-3"
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold text-navy">{spot.zone}</p>
                    <p className="text-xs text-muted-foreground">{spot.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
