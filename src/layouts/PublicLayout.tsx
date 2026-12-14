import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogIn,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Ticket,
  UserCircle2,
  X,
} from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import {
  CampusCoverageDialog,
  CampusSidebarWidgets,
  IntecuNetworkStatusBadge,
  type CoverageModalView,
} from '@/components/CampusSidebarWidgets'
import {
  GMAIL_DESK_EMAIL,
  GMAIL_DESK_MAILTO,
} from '@/components/GmailDeskActions'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/utils'
import { useOnlineStatus } from '@/pwa/usePwa'

const PORTAL_NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true, badge: null },
  { to: '/packages', label: 'Packages', icon: Ticket, end: false, badge: '3 Plans' },
  { to: '/how-it-works', label: 'How it works', icon: BookOpen, end: false, badge: null },
  { to: '/support', label: 'Support & FAQ', icon: HelpCircle, end: false, badge: null },
] as const

export function PublicLayout() {
  const { session, user, isAuthenticated, isPasswordRecovery, isAdmin } = useAuth()
  const location = useLocation()
  const isOnline = useOnlineStatus()
  const hasActiveSession = Boolean(session && user && isAuthenticated && !isPasswordRecovery)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [coverageModal, setCoverageModal] = useState<CoverageModalView>(null)

  // Close mobile drawer automatically on route navigation
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!drawerOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [drawerOpen])

  const renderSidebarBody = (mode: 'desktop' | 'mobile') => {
    const closeDrawer = mode === 'mobile' ? () => setDrawerOpen(false) : undefined
    const navTabIndex = mode === 'desktop' && !desktopSidebarOpen ? -1 : 0

    return (
      <div className="flex h-full flex-col bg-white">
        {/* A. Sidebar Header & Network Status */}
        <div className="shrink-0 border-b border-border px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" onClick={closeDrawer} className="min-w-0 shrink-0" tabIndex={navTabIndex}>
              <BrandMark showSubtitle />
            </Link>
            {mode === 'desktop' ? (
              <button
                type="button"
                onClick={() => setDesktopSidebarOpen(false)}
                aria-label="Close sidebar"
                title="Close sidebar"
                tabIndex={navTabIndex}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-navy"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-navy"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            )}
          </div>

          <div className="mt-2.5">
            <IntecuNetworkStatusBadge />
          </div>
        </div>

        {/* Scrollable Middle Sections */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-3.5">
          {/* B. Section 1: PORTAL NAVIGATION */}
          <div>
            <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Portal Navigation
            </p>
            <nav aria-label="Portal navigation" className="mt-1.5 space-y-0.5">
              {PORTAL_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    tabIndex={navTabIndex}
                    onClick={closeDrawer}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-blue-50 text-primary font-semibold'
                          : 'text-slate-600 hover:bg-surface-subtle hover:text-navy',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-primary"
                          />
                        )}
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0',
                              isActive
                                ? 'text-primary'
                                : 'text-slate-400 group-hover:text-navy',
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={cn(
                              'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                              isActive
                                ? 'bg-primary/15 text-primary'
                                : 'bg-slate-100 text-slate-600',
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>

          {/* C-E. Reusable Campus Widgets: Network & Coverage, Speed Check, Install PWA, Helpdesk */}
          <CampusSidebarWidgets
            navTabIndex={navTabIndex}
            onNavigate={closeDrawer}
            onOpenCoverageModal={setCoverageModal}
          />

          {/* F. Section 5: USER ACCOUNT CARD */}
          <div className="mt-auto pt-1">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
              {hasActiveSession && user ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <UserCircle2 className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-navy">{user.fullName}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-2">
                    <Button
                      asChild
                      size="sm"
                      className="h-9 w-full text-xs"
                      onClick={closeDrawer}
                    >
                      <Link to="/app/dashboard" tabIndex={navTabIndex}>
                        <LayoutDashboard className="h-3.5 w-3.5" />
                        Open Dashboard
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        tabIndex={navTabIndex}
                        onClick={closeDrawer}
                        className="inline-flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-primary hover:underline"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Open Admin Panel
                      </Link>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200">
                      <UserCircle2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navy">Guest Student</p>
                      <p className="text-[10px] text-muted-foreground">
                        Sign in to purchase &amp; save vouchers
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col gap-2">
                    <Button
                      asChild
                      size="sm"
                      className="h-9 w-full text-xs font-semibold"
                      onClick={closeDrawer}
                    >
                      <Link to="/login" tabIndex={navTabIndex}>
                        <LogIn className="h-3.5 w-3.5" />
                        Log in
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>

                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 w-full bg-white text-xs font-medium"
                      onClick={closeDrawer}
                    >
                      <Link to="/register" tabIndex={navTabIndex}>
                        Register
                      </Link>
                    </Button>
                  </div>
                </>
              )}
            </div>

            <p className="mt-2.5 text-center text-[10px] font-medium text-muted-foreground">
              v1.0.0 • OAU INTECU PWA
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Persistent Collapsible Desktop Left Sidebar (lg+) */}
      <aside
        id="public-desktop-sidebar"
        aria-hidden={!desktopSidebarOpen}
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 overflow-hidden bg-white transition-[width] duration-200 ease-out lg:flex',
          desktopSidebarOpen ? 'w-[272px] border-r border-border' : 'w-0 border-r-0',
        )}
      >
        <div className="h-full w-[272px] shrink-0">{renderSidebarBody('desktop')}</div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Reopen Bar (shown only when desktop sidebar is collapsed) */}
        {!desktopSidebarOpen && (
          <header className="sticky top-0 z-30 hidden h-14 items-center justify-between gap-3 border-b border-border bg-white/95 px-6 backdrop-blur-sm lg:flex">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDesktopSidebarOpen(true)}
                aria-label="Open sidebar"
                aria-expanded={desktopSidebarOpen}
                aria-controls="public-desktop-sidebar"
                title="Open sidebar"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-white px-2.5 text-sm font-medium text-navy transition-colors hover:bg-surface-subtle"
              >
                <PanelLeftOpen className="h-4 w-4 text-primary" />
                <span>Menu</span>
              </button>
              <Link to="/" className="shrink-0">
                <BrandMark />
              </Link>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
                  isOnline
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
                    : 'bg-amber-50 text-amber-800 ring-amber-200/80',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isOnline ? 'bg-emerald-500' : 'bg-amber-500',
                  )}
                />
                {isOnline ? 'INTECU Online' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {hasActiveSession ? (
                <>
                  {isAdmin && (
                    <Button asChild variant="outline" size="sm">
                      <Link to="/admin">
                        <ShieldCheck className="h-4 w-4" />
                        Admin Panel
                      </Link>
                    </Button>
                  )}
                  <Button asChild size="sm">
                    <Link to="/app/dashboard">
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/register">Register</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/login">
                      <LogIn className="h-4 w-4" />
                      Log in
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </header>
        )}

        {/* Compact Mobile & Tablet Top Header Bar (< lg) */}
        <header className="sticky top-0 z-40 border-b border-border bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-white text-navy transition-colors hover:bg-surface-subtle"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                aria-controls="public-mobile-drawer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link to="/" className="min-w-0 shrink-0">
                <BrandMark />
              </Link>
              <span
                className={cn(
                  'hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset min-[380px]:inline-flex',
                  isOnline
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
                    : 'bg-amber-50 text-amber-800 ring-amber-200/80',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isOnline ? 'bg-emerald-500' : 'bg-amber-500',
                  )}
                />
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {hasActiveSession ? (
                <>
                  {isAdmin && (
                    <Button asChild variant="outline" size="sm" className="h-9 px-2.5 text-xs">
                      <Link to="/admin">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Admin</span>
                      </Link>
                    </Button>
                  )}
                  <Button asChild size="sm" className="h-9 px-3 text-xs">
                    <Link to="/app/dashboard">
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      <span>Dashboard</span>
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="hidden h-9 px-2.5 text-xs min-[360px]:inline-flex"
                  >
                    <Link to="/register">Register</Link>
                  </Button>
                  <Button asChild size="sm" className="h-9 px-3 text-xs">
                    <Link to="/login">
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Log in</span>
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>

        <footer className="border-t border-border bg-white">
          <div className="container py-10">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-3 sm:col-span-2">
                <BrandMark showSubtitle />
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Online voucher purchase and secure account retrieval for Obafemi Awolowo
                  University (OAU) students using INTECU campus internet services.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                  <span className="font-semibold text-navy">Automated Gmail Desk:</span>
                  <a
                    href={GMAIL_DESK_MAILTO}
                    className="inline-flex items-center gap-1.5 break-all font-mono font-medium text-primary hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    {GMAIL_DESK_EMAIL}
                  </a>
                </div>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-navy">
                  Navigate
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  <li>
                    <Link to="/" className="hover:text-navy">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link to="/packages" className="hover:text-navy">
                      Internet Packages
                    </Link>
                  </li>
                  <li>
                    <Link to="/how-it-works" className="hover:text-navy">
                      How it works
                    </Link>
                  </li>
                  <li>
                    <Link to="/support" className="hover:text-navy">
                      Support &amp; FAQ
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-navy">
                  Account
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  <li>
                    <Link to="/login" className="hover:text-navy">
                      Student Sign in
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-navy">
                      Create account
                    </Link>
                  </li>
                  <li>
                    <Link to="/app/vouchers" className="hover:text-navy">
                      Retrieve my vouchers
                    </Link>
                  </li>
                  <li>
                    <Link to="/offline" className="hover:text-navy">
                      Offline usage guide
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
            <div className="mt-8 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <p>© {new Date().getFullYear()} NETPASS. Built for OAU students using INTECU Wi-Fi.</p>
              <p>
                Web orders are stored in your NETPASS account; Gmail orders arrive as official PDF
                receipts.
              </p>
            </div>
          </div>
        </footer>
      </div>

      {/* Smooth Slide-Over Left Navigation Drawer (Mobile & Tablet) */}
      <div
        id="public-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        aria-hidden={!drawerOpen}
        className={cn(
          'fixed inset-0 z-50 lg:hidden',
          drawerOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      >
        <div
          className={cn(
            'fixed inset-0 bg-navy-900/50 transition-opacity duration-200',
            drawerOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />

        <aside
          className={cn(
            'fixed inset-y-0 left-0 w-[280px] max-w-[86vw] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-xl transition-transform duration-200 ease-out',
            drawerOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          {renderSidebarBody('mobile')}
        </aside>
      </div>

      {/* Shared Network & Coverage Info Dialog */}
      <CampusCoverageDialog modal={coverageModal} onClose={() => setCoverageModal(null)} />
    </div>
  )
}
