import { useCallback, useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

// Shared module-level install prompt state so multiple components (sidebar + floating prompt) stay in sync.
let sharedInstallEvent: BeforeInstallPromptEvent | null = null
let sharedInstalled =
  typeof window !== 'undefined'
    ? window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    : false
const installListeners = new Set<() => void>()
let listenersInitialized = false

function notifyInstallListeners() {
  for (const listener of installListeners) {
    listener()
  }
}

function ensureGlobalInstallListeners() {
  if (listenersInitialized || typeof window === 'undefined') return
  listenersInitialized = true

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault()
    sharedInstallEvent = event as BeforeInstallPromptEvent
    notifyInstallListeners()
  })

  window.addEventListener('appinstalled', () => {
    sharedInstallEvent = null
    sharedInstalled = true
    window.localStorage.removeItem('netpass-install-dismissed')
    notifyInstallListeners()
  })
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return isOnline
}

export type InstallTriggerOutcome = 'accepted' | 'dismissed' | 'manual_ios' | 'manual_browser' | 'already_installed'

/**
 * Lightweight hook for triggering PWA installation from UI widgets (e.g. Sidebar)
 * without duplicating service worker registration.
 */
export function usePwaInstall() {
  const [, forceUpdate] = useState(0)
  const [isIOS] = useState(() =>
    typeof navigator !== 'undefined'
      ? /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      : false,
  )

  useEffect(() => {
    ensureGlobalInstallListeners()
    const onChange = () => forceUpdate((n) => n + 1)
    installListeners.add(onChange)
    return () => {
      installListeners.delete(onChange)
    }
  }, [])

  const promptInstall = useCallback(async (): Promise<InstallTriggerOutcome> => {
    if (sharedInstalled) return 'already_installed'
    if (sharedInstallEvent) {
      await sharedInstallEvent.prompt()
      const choice = await sharedInstallEvent.userChoice
      if (choice.outcome === 'accepted') {
        sharedInstallEvent = null
        sharedInstalled = true
        notifyInstallListeners()
        return 'accepted'
      }
      window.localStorage.setItem('netpass-install-dismissed', '1')
      notifyInstallListeners()
      return 'dismissed'
    }
    return isIOS ? 'manual_ios' : 'manual_browser'
  }, [isIOS])

  return {
    isInstalled: sharedInstalled,
    hasNativePrompt: Boolean(sharedInstallEvent) && !sharedInstalled,
    isIOS,
    promptInstall,
  }
}

export function usePwaControls() {
  const isOnline = useOnlineStatus()
  const { isInstalled, hasNativePrompt, isIOS, promptInstall } = usePwaInstall()
  const [installDismissed, setInstallDismissed] = useState(() =>
    typeof window !== 'undefined'
      ? window.localStorage.getItem('netpass-install-dismissed') === '1'
      : false,
  )
  const [manualInstallDismissed, setManualInstallDismissed] = useState(() =>
    typeof window !== 'undefined'
      ? window.localStorage.getItem('netpass-manual-install-dismissed') === '1'
      : false,
  )

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      // Service worker registration failure should never break normal web usage.
    },
  })

  const triggerInstall = useCallback(async () => {
    const outcome = await promptInstall()
    if (outcome === 'dismissed') {
      setInstallDismissed(true)
    }
  }, [promptInstall])

  const dismissInstall = useCallback(() => {
    setInstallDismissed(true)
    window.localStorage.setItem('netpass-install-dismissed', '1')
  }, [])

  const dismissManualInstall = useCallback(() => {
    setManualInstallDismissed(true)
    window.localStorage.setItem('netpass-manual-install-dismissed', '1')
  }, [])

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false)
  }, [setNeedRefresh])

  const applyUpdate = useCallback(() => {
    void updateServiceWorker(true)
  }, [updateServiceWorker])

  return {
    isOnline,
    isInstalled,
    canInstall: hasNativePrompt && !installDismissed && !isInstalled,
    canShowIOSInstall: isIOS && !hasNativePrompt && !isInstalled && !manualInstallDismissed,
    dismissManualInstall,
    triggerInstall,
    dismissInstall,
    needRefresh,
    applyUpdate,
    dismissUpdate,
  }
}
