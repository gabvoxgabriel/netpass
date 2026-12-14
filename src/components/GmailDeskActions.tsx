import { useEffect, useState, type ReactNode } from 'react'
import { Check, Copy, ExternalLink, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const GMAIL_DESK_EMAIL = 'netpass.confirm@gmail.com'
export const GMAIL_WEB_COMPOSE_URL =
  'https://mail.google.com/mail/?view=cm&fs=1&to=netpass.confirm@gmail.com&su=NETPASS%20Wi-Fi%20Voucher&body=Hi'
export const MAILTO_COMPOSE_URL =
  'mailto:netpass.confirm@gmail.com?subject=NETPASS%20Wi-Fi%20Voucher&body=Hi'

export function isMobileDevice(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  )
}

export function getGmailComposeLinkProps() {
  const isMobile = isMobileDevice()
  if (isMobile) {
    return {
      href: MAILTO_COMPOSE_URL,
      isMobile: true as const,
    }
  }
  return {
    href: GMAIL_WEB_COMPOSE_URL,
    target: '_blank' as const,
    rel: 'noopener noreferrer',
    isMobile: false as const,
  }
}

export function useCopyGmailDeskEmail() {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2200)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copyEmail = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(GMAIL_DESK_EMAIL)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = GMAIL_DESK_EMAIL
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
    } catch {
      // Fallback if clipboard permissions are blocked
      const textarea = document.createElement('textarea')
      textarea.value = GMAIL_DESK_EMAIL
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setCopied(true)
      } finally {
        document.body.removeChild(textarea)
      }
    }
  }

  return { copied, copyEmail }
}

interface GmailDeskEmailLinkProps {
  className?: string
  children?: ReactNode
  title?: string
}

export function GmailDeskEmailLink({
  className,
  children,
  title = 'Compose pre-filled email to NETPASS Gmail Automated Desk',
}: GmailDeskEmailLinkProps) {
  const { isMobile: _isMobile, ...linkProps } = getGmailComposeLinkProps()

  return (
    <a {...linkProps} title={title} className={className}>
      {children ?? GMAIL_DESK_EMAIL}
    </a>
  )
}

interface GmailDeskActionsProps {
  compact?: boolean
  className?: string
  showMailAppFallback?: boolean
}

export function GmailDeskActions({
  compact = false,
  className,
  showMailAppFallback = true,
}: GmailDeskActionsProps) {
  const { copied, copyEmail } = useCopyGmailDeskEmail()
  const { isMobile, ...primaryLinkProps } = getGmailComposeLinkProps()

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          size={compact ? 'sm' : 'default'}
          onClick={copyEmail}
          className={cn(
            'bg-white',
            copied &&
              'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-800',
          )}
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-primary" />
              Copy Email
            </>
          )}
        </Button>

        <Button asChild size={compact ? 'sm' : 'default'}>
          <a {...primaryLinkProps}>
            <Mail className="h-4 w-4" />
            Email NETPASS
            {!isMobile && <ExternalLink className="h-3.5 w-3.5 opacity-80" />}
          </a>
        </Button>
      </div>

      {!isMobile && showMailAppFallback && (
        <a
          href={MAILTO_COMPOSE_URL}
          className="inline-flex w-fit items-center gap-1 text-[11px] font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
        >
          Use default mail app
        </a>
      )}
    </div>
  )
}
