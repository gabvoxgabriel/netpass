import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AdminLayout } from '@/layouts/AdminLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { StudentLayout } from '@/layouts/StudentLayout'
import { AuthFlipCardPage } from '@/features/auth/AuthFlipCardPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { CheckoutPage } from '@/features/checkout/CheckoutPage'
import { PaymentCallbackPage } from '@/features/checkout/PaymentCallbackPage'
import { PaymentStatusPage } from '@/features/checkout/PaymentStatusPage'
import { NotFoundPage } from '@/features/NotFoundPage'
import { HomePage } from '@/features/packages/HomePage'
import { HowItWorksPage } from '@/features/packages/HowItWorksPage'
import { PackagesPage } from '@/features/packages/PackagesPage'
import { StudentPackagesPage } from '@/features/packages/StudentPackagesPage'
import { SupportPage } from '@/features/packages/SupportPage'
import { PurchaseDetailPage } from '@/features/purchases/PurchaseDetailPage'
import { StudentAccountPage } from '@/features/purchases/StudentAccountPage'
import { StudentDashboardPage } from '@/features/purchases/StudentDashboardPage'
import { StudentVouchersPage } from '@/features/vouchers/StudentVouchersPage'
import { OfflineFallbackPage } from '@/pwa/OfflineFallbackPage'
import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from './guards'

// Code-split admin pages so student sessions never download administrator workspace chunks
const AdminDashboardPage = lazy(() =>
  import('@/features/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
)
const AdminPackagesPage = lazy(() =>
  import('@/features/admin/AdminPackagesPage').then((m) => ({ default: m.AdminPackagesPage })),
)
const AdminVouchersPage = lazy(() =>
  import('@/features/admin/AdminVouchersPage').then((m) => ({ default: m.AdminVouchersPage })),
)
const AdminTransactionsPage = lazy(() =>
  import('@/features/admin/AdminTransactionsPage').then((m) => ({
    default: m.AdminTransactionsPage,
  })),
)
const AdminStudentsPage = lazy(() =>
  import('@/features/admin/AdminStudentsPage').then((m) => ({ default: m.AdminStudentsPage })),
)
const AdminReportsPage = lazy(() =>
  import('@/features/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })),
)
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
)

function AdminRouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
      Loading administrator workspace...
    </div>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public & Auth Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/offline" element={<OfflineFallbackPage />} />

        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <AuthFlipCardPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <AuthFlipCardPage />
            </PublicOnlyRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected Checkout & Gateway Verification Routes */}
        <Route
          path="/checkout/:packageId"
          element={
            <ProtectedRoute>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout/status/:purchaseId"
          element={
            <ProtectedRoute>
              <PaymentStatusPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout/callback"
          element={
            <ProtectedRoute>
              <PaymentCallbackPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Protected Student Workspace (/app/*) */}
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <StudentLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboardPage />} />
        <Route path="history" element={<StudentDashboardPage />} />
        <Route path="packages" element={<StudentPackagesPage />} />
        <Route path="vouchers" element={<StudentVouchersPage />} />
        <Route path="purchases/:id" element={<PurchaseDetailPage />} />
        <Route path="account" element={<StudentAccountPage />} />
      </Route>

      {/* Protected Administrator Workspace (/admin/* — strictly `admin` and `owner` only) */}
      <Route
        path="/admin"
        element={
          <RoleRoute allowedRoles={['admin', 'owner']}>
            <AdminLayout />
          </RoleRoute>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminDashboardPage />
            </Suspense>
          }
        />
        <Route
          path="packages"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminPackagesPage />
            </Suspense>
          }
        />
        <Route
          path="vouchers"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminVouchersPage />
            </Suspense>
          }
        />
        <Route
          path="transactions"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminTransactionsPage />
            </Suspense>
          }
        />
        <Route
          path="students"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminStudentsPage />
            </Suspense>
          }
        />
        <Route
          path="reports"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminReportsPage />
            </Suspense>
          }
        />
        <Route
          path="settings"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminSettingsPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  )
}
