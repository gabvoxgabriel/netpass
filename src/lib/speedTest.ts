import { env } from './env'

export type ConnectionQuality = 'fast' | 'moderate' | 'slow'

export type SpeedTestErrorCode = 'offline' | 'aborted' | 'timeout' | 'network'

export interface BrowserConnectionInfo {
  supported: boolean
  effectiveType: string | null
  downlinkMbps: number | null
  rttMs: number | null
}

export interface SpeedTestResult {
  latencyMs: number
  downloadMbps: number
  bytesTransferred: number
  durationMs: number
  quality: ConnectionQuality
  checkedAt: string
}

export interface SpeedTestOptions {
  signal?: AbortSignal
  hardTimeoutMs?: number
  downloadWindowMs?: number
  warmupTrimMs?: number
  pingUrl?: string
  payloadUrl?: string
}

export class SpeedTestError extends Error {
  readonly code: SpeedTestErrorCode

  constructor(code: SpeedTestErrorCode, message: string) {
    super(message)
    this.name = 'SpeedTestError'
    this.code = code
  }
}

interface NetworkInformationLike extends EventTarget {
  readonly effectiveType?: string
  readonly downlink?: number
  readonly rtt?: number
}

interface NavigatorWithConnection extends Navigator {
  readonly connection?: NetworkInformationLike
  readonly mozConnection?: NetworkInformationLike
  readonly webkitConnection?: NetworkInformationLike
}

function getNavigatorConnection(): NetworkInformationLike | null {
  if (typeof navigator === 'undefined') return null
  const nav = navigator as NavigatorWithConnection
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null
}

/**
 * Reads supplementary browser Network Information API hints when supported.
 * Displayed only as idle context — superseded once a real speed test completes.
 */
export function getBrowserConnectionInfo(): BrowserConnectionInfo {
  const conn = getNavigatorConnection()
  if (!conn) {
    return {
      supported: false,
      effectiveType: null,
      downlinkMbps: null,
      rttMs: null,
    }
  }

  return {
    supported: true,
    effectiveType:
      typeof conn.effectiveType === 'string' && conn.effectiveType.length > 0
        ? conn.effectiveType.toUpperCase()
        : null,
    downlinkMbps:
      typeof conn.downlink === 'number' && Number.isFinite(conn.downlink) ? conn.downlink : null,
    rttMs: typeof conn.rtt === 'number' && Number.isFinite(conn.rtt) ? conn.rtt : null,
  }
}

export function subscribeBrowserConnection(onChange: () => void): () => void {
  const conn = getNavigatorConnection()
  if (!conn || typeof conn.addEventListener !== 'function') {
    return () => {}
  }

  conn.addEventListener('change', onChange)
  return () => {
    conn.removeEventListener('change', onChange)
  }
}

export function appendCacheBuster(url: string): string {
  const separator = url.includes('?') ? '&' : '?'
  const nonce = Math.random().toString(36).slice(2, 8)
  return `${url}${separator}t=${Date.now()}_${nonce}`
}

export function classifyConnectionQuality(
  downloadMbps: number,
  latencyMs: number,
): ConnectionQuality {
  if (downloadMbps >= 10 && latencyMs < 150) {
    return 'fast'
  }
  if (downloadMbps >= 2) {
    return 'moderate'
  }
  return 'slow'
}

const DEFAULT_HARD_TIMEOUT_MS = 10_000
const DEFAULT_DOWNLOAD_WINDOW_MS = 2_500
const DEFAULT_WARMUP_TRIM_MS = 250
const MIN_STEADY_WINDOW_MS = 1_200
const MAX_STREAM_REQUESTS = 3

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2
  }
  return sorted[mid]
}

async function runSinglePing(url: string, signal: AbortSignal): Promise<number> {
  const start = performance.now()
  const response = await fetch(appendCacheBuster(url), {
    method: 'GET',
    mode: 'cors',
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    throw new SpeedTestError('network', 'Could not reach the speed test server.')
  }
  // Drain response body (0 bytes for Cloudflare __down?bytes=0) so timing includes full RTT.
  await response.arrayBuffer()
  return Math.max(1, performance.now() - start)
}

/**
 * Measures latency (ms) via 1 warm-up ping followed by the median of 3 lightweight round-trips.
 */
async function measureMedianLatency(pingUrl: string, signal: AbortSignal): Promise<number> {
  // Warm up DNS / TCP / TLS connection before sampling RTT
  await runSinglePing(pingUrl, signal)

  const samples: number[] = []
  for (let i = 0; i < 3; i += 1) {
    const rtt = await runSinglePing(pingUrl, signal)
    samples.push(rtt)
  }

  return Math.max(1, Math.round(computeMedian(samples)))
}

/**
 * Runs a real, user-triggered external HTTPS latency + sustained streaming download speed test.
 * - Uses 1 warm-up ping + median of 3 lightweight round-trips for stable latency (ms).
 * - Streams download bytes with a 2.5s window cap and 250ms TCP/TLS warm-up trim to avoid
 *   millisecond timing jitter while minimizing mobile data consumption.
 */
export async function runConnectionSpeedTest(
  options: SpeedTestOptions = {},
): Promise<SpeedTestResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new SpeedTestError('offline', 'You are currently offline. Reconnect to run a test.')
  }

  const {
    signal: externalSignal,
    hardTimeoutMs = DEFAULT_HARD_TIMEOUT_MS,
    downloadWindowMs = DEFAULT_DOWNLOAD_WINDOW_MS,
    warmupTrimMs = DEFAULT_WARMUP_TRIM_MS,
    pingUrl = env.speedTestPingUrl,
    payloadUrl = env.speedTestUrl,
  } = options

  const masterController = new AbortController()
  let hardTimedOut = false
  let cancelledByCaller = false

  const handleExternalAbort = () => {
    cancelledByCaller = true
    masterController.abort()
  }

  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new SpeedTestError('aborted', 'Speed test cancelled.')
    }
    externalSignal.addEventListener('abort', handleExternalAbort, { once: true })
  }

  const hardTimeoutId = window.setTimeout(() => {
    hardTimedOut = true
    masterController.abort()
  }, hardTimeoutMs)

  let downloadWindowTimerId: number | null = null

  try {
    // 1. Latency: 1 warm-up ping + median of 3 lightweight round-trips
    const latencyMs = await measureMedianLatency(pingUrl, masterController.signal)

    // 2. Download throughput: sustained stream capped at 2.5s with 250ms warm-up trim
    const downloadController = new AbortController()
    let windowExpired = false

    const relayMasterAbort = () => {
      downloadController.abort()
    }
    masterController.signal.addEventListener('abort', relayMasterAbort, { once: true })

    const downloadStart = performance.now()
    downloadWindowTimerId = window.setTimeout(() => {
      windowExpired = true
      downloadController.abort()
    }, downloadWindowMs)

    let totalBytes = 0
    let steadyBytes = 0
    let steadyStart: number | null = null
    let steadyEnd: number | null = null

    try {
      for (let attempt = 0; attempt < MAX_STREAM_REQUESTS; attempt += 1) {
        if (windowExpired || masterController.signal.aborted) {
          break
        }

        const response = await fetch(appendCacheBuster(payloadUrl), {
          method: 'GET',
          mode: 'cors',
          cache: 'no-store',
          signal: downloadController.signal,
        })

        if (!response.ok) {
          throw new SpeedTestError('network', 'Could not download speed test stream.')
        }

        const reader = response.body?.getReader()
        if (reader) {
          try {
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              if (!value || value.byteLength === 0) continue

              const now = performance.now()
              const chunkSize = value.byteLength
              totalBytes += chunkSize

              if (now - downloadStart >= warmupTrimMs) {
                if (steadyStart === null) {
                  // Mark start of steady-state window; exclude bytes accumulated during warm-up
                  steadyStart = now
                  steadyEnd = now
                } else {
                  steadyBytes += chunkSize
                  steadyEnd = now
                }
              }
            }
          } finally {
            reader.releaseLock()
          }
        } else {
          // Fallback for browsers without ReadableStream body reader
          const buffer = await response.arrayBuffer()
          const now = performance.now()
          totalBytes += buffer.byteLength
          if (now - downloadStart >= warmupTrimMs) {
            if (steadyStart === null) {
              steadyStart = downloadStart + warmupTrimMs
            }
            steadyBytes += buffer.byteLength
            steadyEnd = now
          }
        }

        // Stop early if we already captured a steady window of >= 1.2s
        const currentSteadyDuration =
          steadyStart !== null && steadyEnd !== null ? steadyEnd - steadyStart : 0
        if (currentSteadyDuration >= MIN_STEADY_WINDOW_MS) {
          break
        }
      }
    } catch (streamErr) {
      // Aborting at the 2.5s window cap is expected and completes the test cleanly.
      if (!windowExpired) {
        throw streamErr
      }
    } finally {
      masterController.signal.removeEventListener('abort', relayMasterAbort)
      if (downloadWindowTimerId !== null) {
        window.clearTimeout(downloadWindowTimerId)
        downloadWindowTimerId = null
      }
    }

    const totalDurationMs = Math.max(1, performance.now() - downloadStart)

    if (totalBytes <= 0) {
      throw new SpeedTestError('network', 'No data was received during the speed test.')
    }

    // Prefer the trimmed steady-state window when valid; otherwise use full transfer fallback.
    const steadyDurationMs =
      steadyStart !== null && steadyEnd !== null ? steadyEnd - steadyStart : 0
    const useSteadyWindow = steadyBytes > 0 && steadyDurationMs >= 150

    const measuredBytes = useSteadyWindow ? steadyBytes : totalBytes
    const measuredDurationMs = useSteadyWindow ? steadyDurationMs : totalDurationMs
    const durationSeconds = Math.max(measuredDurationMs / 1000, 0.05)

    const rawMbps = (measuredBytes * 8) / (durationSeconds * 1_000_000)
    const downloadMbps = Math.round(rawMbps * 10) / 10
    const quality = classifyConnectionQuality(downloadMbps, latencyMs)

    return {
      latencyMs,
      downloadMbps,
      bytesTransferred: totalBytes,
      durationMs: Math.round(measuredDurationMs),
      quality,
      checkedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
  } catch (err) {
    if (err instanceof SpeedTestError) {
      throw err
    }
    if (hardTimedOut) {
      throw new SpeedTestError(
        'timeout',
        'Speed test timed out. Connection appears slow or unstable.',
      )
    }
    if (cancelledByCaller || (err instanceof DOMException && err.name === 'AbortError')) {
      throw new SpeedTestError('aborted', 'Speed test cancelled.')
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new SpeedTestError('offline', 'Connection dropped while testing.')
    }
    throw new SpeedTestError('network', 'Unable to complete the speed test right now.')
  } finally {
    window.clearTimeout(hardTimeoutId)
    if (downloadWindowTimerId !== null) {
      window.clearTimeout(downloadWindowTimerId)
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', handleExternalAbort)
    }
  }
}
