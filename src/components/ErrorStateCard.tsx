import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  CloudOff,
  Loader2,
  RefreshCw,
  ShieldAlert,
  WifiOff,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface ErrorStateSecondaryAction {
  label: string
  to?: string
  onClick?: () => void
  icon?: ReactNode
}

export interface ErrorStateCardProps {
  title?: string
  /** Optional friendly override message. Raw technical errors should be passed via `error`. */
  message?: string
  /** Fallback explanation when no specific classification applies. */
  fallbackMessage?: string
  /** Raw error object or string; classified into calm, human-friendly messaging automatically. */
  error?: unknown
  /** Optional explicit diagnostic string for the collapsible Technical details section. */
  technicalDetails?: string
  /** Primary retry handler. Supports both sync and async callbacks. */
  onRetry?: () => void | Promise<unknown>
  /** External retrying state (e.g., TanStack Query `isFetching`). */
  isRetrying?: boolean
  retryLabel?: string
  /** Optional secondary navigation or button action (e.g. Back to Dashboard / Switch to Student View). */
  secondaryAction?: ErrorStateSecondaryAction
  /** Custom icon override for the soft icon badge. */
  icon?: ReactNode
  /** Whether to show the collapsible Technical details toggle when diagnostics exist (default: true). */
  showTechnicalDetails?: boolean
  className?: string
}

type ErrorCategory = 'edge_function' | 'network' | 'auth' | 'backend' | 'generic'

interface ClassifiedError {
  category: ErrorCategory
  friendlyMessage: string
  sanitizedDetails: string | null
}

const EDGE_FUNCTION_PATTERN =
  /failed to send a request to the edge function|edge function returned a non-2xx|functionsfetcherror|functionsrelayerror|relay error|function.*not found/i

const NETWORK_PATTERN =
  /offline|internet connection|failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected|timed out|timeout|econnrefused|enotfound/i

const AUTH_PATTERN =
  /unauthorized|not authenticated|forbidden|permission denied|row-level security|jwt|session expired/i

const BACKEND_SCHEMA_PATTERN =
  /column .* does not exist|relation .* does not exist|syntax error|pgrst\d+|internal server error|bad gateway|service unavailable/i

function extractRawErrorMessage(error: unknown): string | null {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim()
  }
  if (typeof error === 'string' && error.trim()) {
    return error.trim()
  }
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  ) {
    const msg = (error as { message: string }).message.trim()
    if (msg) return msg
  }
  return null
}

/**
 * Redacts potential tokens, JWTs, API keys, passwords, or voucher-like strings
 * before exposing diagnostics inside the opt-in Technical details drawer.
 */
function sanitizeTechnicalDetails(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-token]')
    .replace(
      /\b(apikey|api_key|token|secret|password|authorization)\s*[:=]\s*[^\s,;]+/gi,
      '$1=[redacted]',
    )
    .replace(/\b(?:INTECU|VCH|PIN)[-_A-Z0-9]{6,}\b/gi, '[redacted-code]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 360)
}

function looksTechnical(text: string): boolean {
  return (
    EDGE_FUNCTION_PATTERN.test(text) ||
    NETWORK_PATTERN.test(text) ||
    BACKEND_SCHEMA_PATTERN.test(text) ||
    /^\s*[{[]/.test(text) ||
    /https?:\/\//i.test(text) ||
    text.length > 220
  )
}

function classifyError({
  error,
  message,
  fallbackMessage,
  technicalDetails,
}: {
  error?: unknown
  message?: string
  fallbackMessage: string
  technicalDetails?: string
}): ClassifiedError {
  const rawFromError = extractRawErrorMessage(error)
  const candidateRaw = rawFromError ?? message?.trim() ?? null
  const combinedForMatch = [rawFromError, message, technicalDetails].filter(Boolean).join(' ')
  const isBrowserOffline = typeof navigator !== 'undefined' && !navigator.onLine

  const rawDetailSource = technicalDetails?.trim() || rawFromError || (message && looksTechnical(message) ? message : null)
  const sanitizedDetails = rawDetailSource ? sanitizeTechnicalDetails(rawDetailSource) : null

  if (EDGE_FUNCTION_PATTERN.test(combinedForMatch)) {
    return {
      category: 'edge_function',
      friendlyMessage:
        "The backend service isn't reachable right now. If you're still setting up Supabase Edge Functions, deploy them or try again shortly.",
      sanitizedDetails,
    }
  }

  if (isBrowserOffline || NETWORK_PATTERN.test(combinedForMatch)) {
    return {
      category: 'network',
      friendlyMessage:
        "We couldn't reach the NETPASS server right now. Check your internet connection and try again in a moment.",
      sanitizedDetails,
    }
  }

  if (AUTH_PATTERN.test(combinedForMatch)) {
    return {
      category: 'auth',
      friendlyMessage:
        "Your session couldn't be verified for this action. Refresh the page or sign in again to continue.",
      sanitizedDetails,
    }
  }

  if (BACKEND_SCHEMA_PATTERN.test(combinedForMatch)) {
    return {
      category: 'backend',
      friendlyMessage:
        'The backend service returned an unexpected response while loading this data. Please try again shortly.',
      sanitizedDetails,
    }
  }

  if (message && !looksTechnical(message)) {
    return {
      category: 'generic',
      friendlyMessage: message,
      sanitizedDetails:
        sanitizedDetails && sanitizedDetails !== message.trim() ? sanitizedDetails : null,
    }
  }

  if (candidateRaw && !looksTechnical(candidateRaw)) {
    return {
      category: 'generic',
      friendlyMessage: candidateRaw,
      sanitizedDetails:
        technicalDetails?.trim() ? sanitizeTechnicalDetails(technicalDetails) : null,
    }
  }

  return {
    category: 'generic',
    friendlyMessage: fallbackMessage,
    sanitizedDetails,
  }
}

function getCategoryVisual(category: ErrorCategory): {
  badgeClassName: string
  defaultIcon: ReactNode
} {
  switch (category) {
    case 'edge_function':
      return {
        badgeClassName: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
        defaultIcon: <CloudOff className="h-5 w-5" />,
      }
    case 'network':
      return {
        badgeClassName: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
        defaultIcon: <WifiOff className="h-5 w-5" />,
      }
    case 'auth':
      return {
        badgeClassName: 'bg-blue-50 text-primary ring-1 ring-blue-200/80',
        defaultIcon: <ShieldAlert className="h-5 w-5" />,
      }
    case 'backend':
    case 'generic':
    default:
      return {
        badgeClassName: 'bg-red-50 text-red-700 ring-1 ring-red-200/80',
        defaultIcon: <AlertCircle className="h-5 w-5" />,
      }
  }
}

export function ErrorStateCard({
  title = 'Unable to load this section',
  message,
  fallbackMessage = 'Something went wrong while loading this data. Please try again in a moment.',
  error,
  technicalDetails,
  onRetry,
  isRetrying = false,
  retryLabel = 'Try again',
  secondaryAction,
  icon,
  showTechnicalDetails = true,
  className,
}: ErrorStateCardProps) {
  const [localRetrying, setLocalRetrying] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const detailsId = useId()

  const classified = classifyError({
    error,
    message,
    fallbackMessage,
    technicalDetails,
  })
  const visual = getCategoryVisual(classified.category)
  const retrying = Boolean(isRetrying || localRetrying)
  const hasDetails = showTechnicalDetails && Boolean(classified.sanitizedDetails)

  const handleRetry = async () => {
    if (!onRetry || retrying) return
    setLocalRetrying(true)
    try {
      await onRetry()
    } finally {
      setLocalRetrying(false)
    }
  }

  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl border border-border bg-card p-6 text-center shadow-card sm:p-8',
        className,
      )}
    >
      <div
        className={cn(
          'mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full',
          visual.badgeClassName,
        )}
        aria-hidden="true"
      >
        {icon ?? visual.defaultIcon}
      </div>

      <h3 className="text-base font-semibold tracking-tight text-navy sm:text-lg">{title}</h3>

      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
        {classified.friendlyMessage}
      </p>

      {(onRetry || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleRetry()}
              disabled={retrying}
              className="min-w-[124px]"
            >
              {retrying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Retrying...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  {retryLabel}
                </>
              )}
            </Button>
          )}

          {secondaryAction &&
            (secondaryAction.to ? (
              <Button asChild variant="outline" size="sm">
                <Link to={secondaryAction.to}>
                  {secondaryAction.icon}
                  {secondaryAction.label}
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.icon}
                {secondaryAction.label}
              </Button>
            ))}
        </div>
      )}

      {hasDetails && (
        <div className="mx-auto mt-5 max-w-lg border-t border-border/70 pt-4">
          <button
            type="button"
            onClick={() => setDetailsOpen((prev) => !prev)}
            aria-expanded={detailsOpen}
            aria-controls={detailsId}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded"
          >
            <span>Technical details</span>
            {detailsOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {detailsOpen && (
            <div
              id={detailsId}
              className="mt-3 rounded-lg border border-border bg-surface-subtle/80 p-3 text-left font-mono text-xs leading-relaxed text-muted-foreground break-words"
            >
              {classified.sanitizedDetails}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
