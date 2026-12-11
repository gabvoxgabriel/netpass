import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Search, Users } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/StateViews'
import { RoleBadge } from '@/components/StatusBadge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate, formatNaira } from '@/lib/format'
import { adminService } from '@/services'

export function AdminStudentsPage() {
  const [search, setSearch] = useState('')

  const {
    data: students,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'students', search],
    queryFn: () => adminService.listStudents(search),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Accounts"
        description="Inspect registered student accounts and account-level purchase totals. Account roles are read-only and managed server-side."
      />

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, email, or matric number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : isError ? (
        <ErrorStateCard
          title="Could not load student accounts"
          error={error}
          fallbackMessage="Unable to fetch registered student accounts right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Admin Overview',
            to: '/admin',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (students ?? []).length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No matching accounts"
          description="No accounts matched your search term."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Matric No.</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Paid / Total Orders</TableHead>
                  <TableHead className="text-right">Confirmed Spend</TableHead>
                  <TableHead>Last Activity</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(students ?? []).map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <p className="font-medium text-navy">{student.fullName}</p>
                      <p className="text-xs text-muted-foreground">{student.email}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {student.matricNumber || '—'}
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={student.role} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      <span className="font-semibold text-navy">{student.paidPurchases}</span>
                      <span className="text-muted-foreground"> / {student.totalPurchases}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold text-navy">
                      {formatNaira(student.totalSpentKobo)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDate(student.lastPurchaseAt)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDate(student.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
