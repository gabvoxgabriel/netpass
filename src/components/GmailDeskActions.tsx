import { useEffect, useState } from 'react'
import { Check, Copy, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const GMAIL_DESK_EMAIL = 'netpass.confirm@gmail.com'
export const GMAIL_DESK_MAILTO =
  'mailto:netpass.confirm@gmail.com?subject=Hi&body=Hi'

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

interface GmailDeskActionsProps {
  compact?: boolean
  className?: string
}

export function GmailDeskActions({ compact = false, className }: GmailDeskActionsProps) {
  const { copied, copyEmail } = useCopyGmailDeskEmail()

  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      <Button
        type="button"
        variant="outline"
        size={compact ? 'sm' : 'default'}
        onClick={copyEmail}
        className={cn(
          'bg-white',
          copied && 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-800',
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
        <a href={GMAIL_DESK_MAILTO}>
          <Mail className="h-4 w-4" />
          Email NETPASS
        </a>
      </Button>
    </div>
  )
}
