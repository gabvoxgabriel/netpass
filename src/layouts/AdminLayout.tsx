import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import {
  BarChart3,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Ticket,
  Users,
  X,
} from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { RoleBadge } from '@/components/StatusBadge'
import { ViewSwitcher } from '@/components/ViewSwitcher'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/utils'

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/packages', label: 'Packages', icon: Package, end: false },
  { to: '/admin/vouchers', label: 'Vouchers', icon: Ticket, end: false },
  { to: '/admin/transactions', label: 'Transactions', icon: CreditCard, end: false },
  { to: '/admin/students', label: 'Students', icon: Users, end: false },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
]

export function AdminLayout() {
  const { user, signOut } = useAuth()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleLogout = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      await signOut()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Admin Sidebar */}
      <aside
        id="admin-desktop-sidebar"
        aria-hidden={!desktopSidebarOpen}
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 overflow-hidden bg-white transition-[width] duration-200 ease-out lg:flex',
          desktopSidebarOpen ? 'w-64 border-r border-border' : 'w-0 border-r-0',
        )}
      >
        <div className="flex h-full w-64 shrink-0 flex-col">
          <div className="flex h-16 items-center justify-between gap-2 border-b border-border px-4">
            <div className="flex items-center gap-2">
              <Link to="/admin">
                <BrandMark />
              </Link>
              <span className="rounded bg-navy px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                Admin
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen(false)}
              aria-label="Close sidebar"
              title="Close sidebar"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-navy"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="Administrator navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  tabIndex={desktopSidebarOpen ? 0 : -1}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-navy text-white'
                        : 'text-muted-foreground hover:bg-surface-subtle hover:text-navy',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="space-y-3 border-t border-border p-4">
            {user && (
              <div className="rounded-md bg-surface-subtle p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-navy">{user.fullName}</p>
                  <RoleBadge role={user.role} />
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <ViewSwitcher role={user?.role} compact />
              <Button
                variant="ghost"
                size="sm"
                disabled={isSigningOut}
                className="justify-start text-muted-foreground hover:text-destructive"
                onClick={() => void handleLogout()}
              >
                <LogOut className="h-4 w-4" />
                {isSigningOut ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-white px-4 pt-[env(safe-area-inset-top)] sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-navy hover:bg-surface-subtle lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="hidden h-9 w-9 items-center justify-center rounded-md border border-border text-navy transition-colors hover:bg-surface-subtle lg:inline-flex"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              aria-label={desktopSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              aria-expanded={desktopSidebarOpen}
              aria-controls="admin-desktop-sidebar"
              title={desktopSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <BrandMark />
              <span className="rounded bg-navy px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                Admin
              </span>
            </div>
            {!desktopSidebarOpen && (
              <div className="hidden items-center gap-2 lg:flex">
                <BrandMark />
                <span className="rounded bg-navy px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                  Admin
                </span>
              </div>
            )}
            <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
              Administrator Operations Workspace
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ViewSwitcher role={user?.role} compact />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>

      <nav
        aria-label="Mobile administrator navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-white px-[max(0.25rem,env(safe-area-inset-left))] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {ADMIN_NAV.slice(0, 4).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium',
                  isActive ? 'bg-navy text-white' : 'text-muted-foreground',
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate">{item.label}</span>
            </NavLink>
          )
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium text-muted-foreground"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-navy-900/50"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white pb-[env(safe-area-inset-bottom)] shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2">
                <BrandMark />
                <span className="rounded bg-navy px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                  Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close admin menu"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-surface-subtle hover:text-navy"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium',
                        isActive
                          ? 'bg-navy text-white'
                          : 'text-muted-foreground hover:bg-surface-subtle hover:text-navy',
                      )
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>
            <div className="space-y-3 border-t border-border p-4">
              {user && (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy">{user.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <RoleBadge role={user.role} />
                </div>
              )}
              <ViewSwitcher role={user?.role} compact />
              <Button
                variant="outline"
                size="sm"
                disabled={isSigningOut}
                className="w-full justify-start"
                onClick={() => {
                  setDrawerOpen(false)
                  void handleLogout()
                }}
              >
                <LogOut className="h-4 w-4" />
                {isSigningOut ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
