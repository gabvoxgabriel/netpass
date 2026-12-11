import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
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
import { RoleBadge } from '@/components/StatusBadge'
import { ViewSwitcher } from '@/components/ViewSwitcher'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/utils'

const STUDENT_NAV = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/packages', label: 'Packages', icon: Package },
  { to: '/app/vouchers', label: 'My Vouchers', icon: Ticket },
  { to: '/app/history', label: 'History', icon: History },
  { to: '/app/account', label: 'Account', icon: UserCircle2 },
] as const

export function StudentLayout() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [coverageModal, setCoverageModal] = useState<CoverageModalView>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)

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

  const handleSignOut = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    setDrawerOpen(false)
    try {
      await signOut()
    } finally {
      setIsSigningOut(false)
    }
  }

  const renderSidebarBody = (mode: 'desktop' | 'mobile') => {
    const closeDrawer = mode === 'mobile' ? () => setDrawerOpen(false) : undefined
    const navTabIndex = mode === 'desktop' && !desktopSidebarOpen ? -1 : 0

    return (
      <div className="flex h-full flex-col bg-white">
        {/* A. Pinned Sidebar Header & INTECU Network Online Badge */}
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
                aria-label="Close menu"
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

        {/* B. Cleanly Scrollable Middle Section (Student Nav + Campus Widgets) */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-3.5">
          <div>
            <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Student Workspace
            </p>
            <nav aria-label="Student workspace" className="mt-1.5 space-y-0.5">
              {STUDENT_NAV.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    tabIndex={navTabIndex}
                    onClick={closeDrawer}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-blue-50 font-semibold text-primary'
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
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-primary' : 'text-slate-400 group-hover:text-navy',
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>

          {/* Reusable Campus Widgets: Network & Coverage, Connection Speed, Install PWA, Helpdesk */}
          <CampusSidebarWidgets
            navTabIndex={navTabIndex}
            onNavigate={closeDrawer}
            onOpenCoverageModal={setCoverageModal}
          />
        </div>

        {/* C. Pinned Bottom Profile & Sign Out Footer */}
        <div className="shrink-0 space-y-2.5 border-t border-border bg-white p-3.5">
          {user && (
            <div className="rounded-lg border border-slate-200/80 bg-surface-subtle/80 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-navy">{user.fullName}</p>
                <RoleBadge role={user.role} />
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{user.email}</p>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            {/* Rendered strictly for authorised `admin` and `owner` accounts ONLY */}
            <ViewSwitcher role={user?.role} compact />
            <Button
              type="button"
              variant={mode === 'mobile' ? 'outline' : 'ghost'}
              size="sm"
              tabIndex={navTabIndex}
              disabled={isSigningOut}
              className={cn(
                'h-8 w-full justify-start text-xs',
                mode === 'desktop' && 'text-muted-foreground hover:text-destructive',
              )}
              onClick={() => void handleSignOut()}
            >
              <LogOut className="h-3.5 w-3.5" />
              {isSigningOut ? 'Signing out...' : 'Sign out'}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside
        id="student-desktop-sidebar"
        aria-hidden={!desktopSidebarOpen}
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 overflow-hidden bg-white transition-[width] duration-200 ease-out lg:flex',
          desktopSidebarOpen ? 'w-[272px] border-r border-border' : 'w-0 border-r-0',
        )}
      >
        <div className="h-full w-[272px] shrink-0">{renderSidebarBody('desktop')}</div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-white px-4 pt-[env(safe-area-inset-top)] sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-navy hover:bg-surface-subtle lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="student-mobile-drawer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="hidden h-9 w-9 items-center justify-center rounded-md border border-border text-navy transition-colors hover:bg-surface-subtle lg:inline-flex"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              aria-label={desktopSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              aria-expanded={desktopSidebarOpen}
              aria-controls="student-desktop-sidebar"
              title={desktopSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <Link to="/" className="lg:hidden">
              <BrandMark />
            </Link>
            {!desktopSidebarOpen && (
              <Link to="/" className="hidden lg:inline-flex">
                <BrandMark />
              </Link>
            )}
            <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
              Student Workspace
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ViewSwitcher role={user?.role} compact />
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link to="/app/packages">Buy voucher</Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          <div className="mx-auto max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Bottom Mobile Navigation Bar */}
      <nav
        aria-label="Mobile student navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-white px-[max(0.25rem,env(safe-area-inset-left))] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {STUDENT_NAV.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/app/dashboard'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      {/* Smooth Slide-Over Mobile Drawer */}
      <div
        id="student-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Student navigation menu"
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
