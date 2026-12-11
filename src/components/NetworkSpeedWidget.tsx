import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  Clock,
  Gauge,
  Loader2,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react'
import {
  type BrowserConnectionInfo,
  type ConnectionQuality,
  SpeedTestError,
  type SpeedTestResult,
  getBrowserConnectionInfo,
  runConnectionSpeedTest,
  subscribeBrowserConnection,
} from '@/lib/speedTest'
import { cn } from '@/lib/utils'
import { useOnlineStatus } from '@/pwa/usePwa'

type WidgetState = 'idle' | 'testing' | 'result' | 'error'

const QUALITY_STYLES: Record<
  ConnectionQuality,
  { label: string; className: string }
> = {
  fast: {
    label: 'Fast',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  moderate: {
    label: 'Moderate',
    className: 'bg-amber-50 text-amber-800 ring-amber-200',
  },
  slow: {
    label: 'Slow',
    className: 'bg-red-50 text-red-700 ring-red-200',
  },
}

export function NetworkSpeedWidget() {
  const isOnline = useOnlineStatus()
  const [browserConn, setBrowserConn] = useState<BrowserConnectionInfo>(() =>
    getBrowserConnectionInfo(),
  )
  const [status, setStatus] = useState<WidgetState>('idle')
  const [result, setResult] = useState<SpeedTestResult | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return subscribeBrowserConnection(() => {
      setBrowserConn(getBrowserConnectionInfo())
    })
  }, [])

  // Abort any in-flight measurement if the device goes offline.
  useEffect(() => {
    if (!isOnline && abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
      setStatus('idle')
      setErrorMessage(null)
    }
  }, [isOnline])

  // Abort any in-flight test on unmount.
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [])

  const handleStartTest = async () => {
    if (!isOnline) {
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setStatus('testing')
    setErrorMessage(null)

    try {
      const measured = await runConnectionSpeedTest({
        signal: controller.signal,
        hardTimeoutMs: 10_000,
        downloadWindowMs: 2_500,
        warmupTrimMs: 250,
      })
      setResult(measured)
      setStatus('result')
    } catch (err) {
      if (err instanceof SpeedTestError) {
        if (err.code === 'aborted') {
          setStatus(result ? 'result' : 'idle')
          setErrorMessage(null)
        } else if (err.code === 'offline') {
          setStatus('idle')
          setErrorMessage(null)
        } else {
          setStatus('error')
          setErrorMessage(err.message)
        }
      } else {
        setStatus('error')
        setErrorMessage('Unable to complete the speed test right now.')
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
      }
    }
  }

  const handleCancelTest = () => {
    abortRef.current?.abort()
    abortRef.current = null
  }

  const qualityBadge = result ? QUALITY_STYLES[result.quality] : null

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-navy">
          <Gauge className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">Connection Speed</span>
        </div>

        {!isOnline ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            <WifiOff className="h-2.5 w-2.5" />
            Offline
          </span>
        ) : status === 'result' && qualityBadge ? (
          <span
            className={cn(
              'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset',
              qualityBadge.className,
            )}
          >
            {qualityBadge.label}
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {browserConn.effectiveType ?? 'Online'}
          </span>
        )}
      </div>

      {/* Body States */}
      {!isOnline ? (
        <div className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-2 text-[11px] leading-snug text-amber-900">
          Offline — reconnect to campus Wi-Fi or mobile data to test speed.
        </div>
      ) : status === 'testing' ? (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-blue-100 bg-white px-2.5 py-2 text-[11px] text-navy">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
            <span className="truncate">Testing speed...</span>
          </span>
          <button
            type="button"
            onClick={handleCancelTest}
            className="inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-navy"
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
        </div>
      ) : status === 'result' && result ? (
        <div className="mt-2 space-y-1.5 rounded-lg border border-blue-100 bg-white px-2.5 py-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <span className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                <ArrowDown className="h-2.5 w-2.5 text-primary" />
                Download
              </span>
              <p className="mt-0.5 truncate tabular-nums text-xs font-bold text-navy">
                ~{result.downloadMbps.toFixed(1)} Mbps
              </p>
            </div>
            <div className="min-w-0">
              <span className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                <Clock className="h-2.5 w-2.5 text-primary" />
                Latency
              </span>
              <p className="mt-0.5 truncate tabular-nums text-xs font-bold text-navy">
                {result.latencyMs} ms
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1 text-[10px] text-muted-foreground">
            <span>Measured</span>
            <span className="shrink-0 tabular-nums">{result.checkedAt}</span>
          </div>
        </div>
      ) : status === 'error' && errorMessage ? (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200/80 bg-red-50/70 px-2.5 py-2 text-[11px] leading-snug text-red-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      ) : (
        browserConn.supported &&
        (browserConn.downlinkMbps !== null || browserConn.rttMs !== null) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
            {browserConn.downlinkMbps !== null && (
              <span>
                Est.{' '}
                <strong className="font-semibold text-navy">{browserConn.downlinkMbps} Mbps</strong>
              </span>
            )}
            {browserConn.rttMs !== null && (
              <span>
                RTT <strong className="font-semibold text-navy">{browserConn.rttMs} ms</strong>
              </span>
            )}
          </div>
        )
      )}

      {/* Action Button (User-Triggered Only) */}
      <div className="mt-2.5">
        <button
          type="button"
          disabled={!isOnline || status === 'testing'}
          onClick={() => void handleStartTest()}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-navy transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === 'testing' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              Testing...
            </>
          ) : status === 'result' ? (
            <>
              <RefreshCw className="h-3 w-3 text-primary" />
              Test again
            </>
          ) : status === 'error' ? (
            <>
              <RefreshCw className="h-3 w-3 text-primary" />
              Retry test
            </>
          ) : (
            <>
              <Gauge className="h-3.5 w-3.5 text-primary" />
              Check speed
            </>
          )}
        </button>
      </div>

      <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
        Approximate check from your current device/network; does not guarantee live campus portal
        throughput.
      </p>
    </div>
  )
}
