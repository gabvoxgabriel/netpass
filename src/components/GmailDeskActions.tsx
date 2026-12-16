import { useEffect, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, Copy, Inbox, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const GMAIL_DESK_EMAIL = 'netpass.confirm@gmail.com'
export const GMAIL_WEB_COMPOSE_URL =
  'https://mail.google.com/mail/?view=cm&fs=1&to=netpass.confirm@gmail.com&su=NETPASS%20Wi-Fi%20Voucher&body=Hi'
export const MAILTO_COMPOSE_URL =
  'mailto:netpass.confirm@gmail.com?subject=NETPASS%20Wi-Fi%20Voucher&body=Hi'

export const GMAIL_DESK_POST_SEND_TIP =
  "After sending 'Hi' or a reply code, open your Gmail Inbox (or refresh your inbox view) to view and continue the conversation thread. If the reply does not appear within 1 minute, check your Spam/Junk folder and mark it as 'Not spam' so your menu and PDF receipt arrive in your Inbox."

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
  stacked?: boolean
  showPrimaryButton?: boolean
  className?: string
}

export function GmailDeskActions({
  compact = false,
  stacked = false,
  showPrimaryButton = true,
  className,
}: GmailDeskActionsProps) {
  const { copied, copyEmail } = useCopyGmailDeskEmail()
  const { isMobile, ...primaryLinkProps } = getGmailComposeLinkProps()

  return (
    <div
      className={cn(
        'flex gap-2.5',
        stacked ? 'flex-col items-stretch' : 'flex-wrap items-center',
        className,
      )}
    >
      {/* Clickable email pill with inline icon copy button */}
      <div
        className={cn(
          'inline-flex h-9 min-w-0 max-w-full items-center rounded-xl border border-slate-200 bg-white pl-3 pr-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300',
          stacked && 'w-full justify-between',
        )}
      >
        <a
          {...primaryLinkProps}
          title="Compose pre-filled email to netpass.confirm@gmail.com"
          className="min-w-0 truncate font-mono text-xs font-medium text-[#0F172A] transition-colors hover:text-[#2563EB] focus-visible:underline focus-visible:outline-none"
        >
          {GMAIL_DESK_EMAIL}
        </a>

        <div className="ml-2 flex shrink-0 items-center">
          <span aria-hidden="true" className="mr-1 h-4 w-px bg-slate-200" />
          <button
            type="button"
            onClick={copyEmail}
            aria-label={copied ? 'Email address copied' : 'Copy email address'}
            title={copied ? 'Copied!' : 'Copy email address'}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30',
              copied
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]',
            )}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {showPrimaryButton && (
        <Button
          asChild
          size={compact ? 'sm' : 'default'}
          className={cn(
            'h-9 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1D4ED8]',
            stacked && 'w-full justify-center',
          )}
        >
          <a {...primaryLinkProps}>
            <Mail className="h-3.5 w-3.5" />
            Email NETPASS
            {!isMobile && <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />}
          </a>
        </Button>
      )}
    </div>
  )
}

interface GmailDeskPostSendTipProps {
  variant?: 'card' | 'inline'
  compact?: boolean
  className?: string
}

export function GmailDeskPostSendTip({
  variant = 'card',
  compact = false,
  className,
}: GmailDeskPostSendTipProps) {
  const tipContent = (
    <>
      After sending &apos;Hi&apos; or a reply code, open your{' '}
      <span className="font-semibold text-[#0F172A]">Gmail Inbox</span> (or refresh your inbox view)
      to view and continue the conversation thread. If the reply does not appear within 1 minute,
      check your <span className="font-semibold text-[#0F172A]">Spam/Junk</span> folder and mark it
      as <span className="font-semibold text-[#0F172A]">&apos;Not spam&apos;</span> so your menu and
      PDF receipt arrive in your Inbox.
    </>
  )

  if (variant === 'inline') {
    return (
      <div
        className={cn(
          'flex min-w-0 items-start gap-2.5 text-xs leading-relaxed text-slate-600',
          className,
        )}
      >
        <Inbox className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
        <p className="min-w-0 break-words">
          <span className="font-semibold text-[#0F172A]">Where to find replies: </span>
          {tipContent}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex min-w-0 items-start gap-2.5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] text-slate-600',
        compact ? 'px-3 py-2.5 text-[11px] leading-relaxed' : 'px-4 py-3.5 text-xs leading-relaxed',
        className,
      )}
    >
      <Inbox
        className={cn(
          'mt-0.5 shrink-0 text-[#2563EB]',
          compact ? 'h-3.5 w-3.5' : 'h-4 w-4',
        )}
        aria-hidden="true"
      />
      <div className="min-w-0 space-y-0.5">
        <p className="font-semibold text-[#0F172A]">Where to find your replies</p>
        <p className="break-words">{tipContent}</p>
      </div>
    </div>
  )
}
