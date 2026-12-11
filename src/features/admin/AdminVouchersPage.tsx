import { useMemo, useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Plus,
  Search,
  Upload,
} from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/StateViews'
import { VoucherStockBadge } from '@/components/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { parseAndValidateVoucherCsv } from '@/lib/csv'
import { formatDateTime } from '@/lib/format'
import { adminService } from '@/services'
import type { VoucherStockStatus } from '@/types'

const singleVoucherSchema = z.object({
  packageId: z.string().min(1, 'Select a target package.'),
  username: z
    .string()
    .trim()
    .min(1, 'Voucher username is required.')
    .refine((v) => !/\s/.test(v), 'Voucher username cannot contain spaces.'),
  password: z.string().trim().min(1, 'Voucher password is required.'),
  batchRef: z.string().trim().optional().or(z.literal('')),
})

type SingleVoucherFormValues = z.infer<typeof singleVoucherSchema>

export function AdminVouchersPage() {
  const queryClient = useQueryClient()

  // Inventory filters
  const [packageFilter, setPackageFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<VoucherStockStatus | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // CSV upload state
  const [csvRawText, setCsvRawText] = useState('')
  const [csvFilename, setCsvFilename] = useState<string | undefined>(undefined)
  const [csvDefaultPackageId, setCsvDefaultPackageId] = useState<string>('')
  const [showSinglePassword, setShowSinglePassword] = useState(false)
  const [uploadNotice, setUploadNotice] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const { data: packages = [] } = useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: () => adminService.listAllPackages(),
  })

  const {
    data: vouchers,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'vouchers', packageFilter, statusFilter, searchQuery],
    queryFn: () =>
      adminService.listVoucherStock({
        packageId: packageFilter,
        status: statusFilter,
        search: searchQuery,
      }),
  })

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<SingleVoucherFormValues>({
    resolver: zodResolver(singleVoucherSchema),
    defaultValues: {
      packageId: '',
      username: '',
      password: '',
      batchRef: '',
    },
  })

  const uploadMutation = useMutation({
    mutationFn: adminService.uploadVouchers,
    onSuccess: (res) => {
      setUploadError(null)
      const duplicates = res.skippedDuplicatesCount ?? res.duplicateCount ?? 0
      const rejected = res.rejectedRows?.length ?? 0
      const details = [
        `${res.insertedCount} voucher(s) inserted`,
        duplicates > 0 ? `${duplicates} duplicate(s) skipped` : null,
        rejected > 0 ? `${rejected} row(s) rejected` : null,
      ]
        .filter(Boolean)
        .join(', ')
      setUploadNotice(`Batch ${res.batchRef}: ${details}.`)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'vouchers'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    },
    onError: (err) => {
      setUploadNotice(null)
      setUploadError(err instanceof Error ? err.message : 'Unable to upload vouchers.')
    },
  })

  const toggleVoucherMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: 'available' | 'disabled' }) =>
      adminService.updateVoucherStatus(id, next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'vouchers'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    },
  })

  const csvPreview = useMemo(() => {
    if (!csvRawText.trim()) return null
    return parseAndValidateVoucherCsv(csvRawText, packages, csvDefaultPackageId || undefined)
  }, [csvRawText, packages, csvDefaultPackageId])

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setCsvFilename(file.name)
    setUploadNotice(null)
    setUploadError(null)
    const reader = new FileReader()
    reader.onload = () => {
      setCsvRawText(typeof reader.result === 'string' ? reader.result : '')
    }
    reader.readAsText(file)
  }

  const handleSingleSubmit = (values: SingleVoucherFormValues) => {
    setUploadNotice(null)
    setUploadError(null)
    uploadMutation.mutate(
      {
        rows: [
          {
            packageId: values.packageId,
            username: values.username,
            password: values.password,
            batchRef: values.batchRef || undefined,
          },
        ],
      },
      {
        onSuccess: () => {
          reset({
            packageId: values.packageId,
            username: '',
            password: '',
            batchRef: values.batchRef,
          })
        },
      },
    )
  }

  const handleCsvSubmit = () => {
    if (!csvPreview || csvPreview.validRows.length === 0) return
    setUploadNotice(null)
    setUploadError(null)
    uploadMutation.mutate(
      {
        rows: csvPreview.validRows,
        sourceFilename: csvFilename,
      },
      {
        onSuccess: () => {
          setCsvRawText('')
          setCsvFilename(undefined)
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Voucher Inventory & Uploads"
        description="Monitor masked voucher stock by package and status, enter single vouchers, or bulk upload CSV batches with pre-submission validation."
      />

      {uploadNotice && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Upload processed</AlertTitle>
          <AlertDescription>{uploadNotice}</AlertDescription>
        </Alert>
      )}

      {uploadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{uploadError}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="inventory">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="inventory">Stock Inventory</TabsTrigger>
          <TabsTrigger value="single">Single Entry</TabsTrigger>
          <TabsTrigger value="csv">CSV Bulk Upload</TabsTrigger>
        </TabsList>

        {/* Tab 1: Stock Inventory */}
        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search masked username, batch, ref..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              <Select value={packageFilter} onValueChange={setPackageFilter}>
                <SelectTrigger aria-label="Filter by package">
                  <SelectValue placeholder="All packages" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All packages</SelectItem>
                  {packages.map((pkg) => (
                    <SelectItem key={pkg.id} value={pkg.id}>
                      {pkg.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => setStatusFilter(val as VoucherStockStatus | 'all')}
              >
                <SelectTrigger aria-label="Filter by stock status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="reserved">Reserved</SelectItem>
                  <SelectItem value="sold">Sold</SelectItem>
                  <SelectItem value="disabled">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {isLoading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : isError ? (
            <ErrorStateCard
              title="Unable to load voucher stock"
              error={error}
              fallbackMessage="Unable to load voucher inventory right now."
              onRetry={() => refetch()}
              isRetrying={isFetching}
              secondaryAction={{
                label: 'Back to Admin Overview',
                to: '/admin',
                icon: <ArrowLeft className="h-4 w-4" />,
              }}
            />
          ) : (vouchers ?? []).length === 0 ? (
            <EmptyState
              title="No matching vouchers"
              description="Try adjusting your package or stock status filter, or upload a new voucher batch."
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Masked Username</TableHead>
                      <TableHead>Package</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Assigned Ref</TableHead>
                      <TableHead>Added</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(vouchers ?? []).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs font-semibold text-navy">
                          {item.maskedCode}
                        </TableCell>
                        <TableCell className="font-medium text-navy">{item.packageName}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {item.batchRef}
                        </TableCell>
                        <TableCell>
                          <VoucherStockBadge status={item.status} />
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {item.assignedPurchaseRef ?? '—'}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatDateTime(item.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.status === 'available' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={toggleVoucherMutation.isPending}
                              onClick={() =>
                                toggleVoucherMutation.mutate({ id: item.id, next: 'disabled' })
                              }
                            >
                              Disable
                            </Button>
                          ) : item.status === 'disabled' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={toggleVoucherMutation.isPending}
                              onClick={() =>
                                toggleVoucherMutation.mutate({ id: item.id, next: 'available' })
                              }
                            >
                              Re-enable
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Locked</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 2: Single Voucher Entry */}
        <TabsContent value="single">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle className="text-base">Add Single Voucher</CardTitle>
              <CardDescription>
                Submits a username and password directly to the `admin-upload-vouchers` service
                endpoint. Credentials are never retained in browser storage.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(handleSingleSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="single-pkg">Package</Label>
                  <Select
                    value={watch('packageId')}
                    onValueChange={(val) => setValue('packageId', val, { shouldValidate: true })}
                  >
                    <SelectTrigger id="single-pkg">
                      <SelectValue placeholder="Choose package" />
                    </SelectTrigger>
                    <SelectContent>
                      {packages.map((pkg) => (
                        <SelectItem key={pkg.id} value={pkg.id}>
                          {pkg.name} ({pkg.validityLabel})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.packageId && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.packageId.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="single-username">Voucher username</Label>
                  <Input
                    id="single-username"
                    placeholder="e.g. INTECU-14D-9910-ABCD"
                    autoComplete="off"
                    {...register('username')}
                  />
                  {errors.username && (
                    <p className="text-xs font-medium text-destructive">{errors.username.message}</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="single-password">Voucher password</Label>
                      <button
                        type="button"
                        onClick={() => setShowSinglePassword((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        {showSinglePassword ? (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Hide
                          </>
                        ) : (
                          <>
                            <Eye className="h-3 w-3" />
                            Show
                          </>
                        )}
                      </button>
                    </div>
                    <Input
                      id="single-password"
                      type={showSinglePassword ? 'text' : 'password'}
                      placeholder="Enter voucher password"
                      autoComplete="new-password"
                      {...register('password')}
                    />
                    {errors.password && (
                      <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="single-batch">
                      Batch ref <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Input id="single-batch" placeholder="BATCH-2026-12C" {...register('batchRef')} />
                  </div>
                </div>

                <Button type="submit" disabled={uploadMutation.isPending}>
                  {uploadMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Add voucher to stock
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: CSV Bulk Upload with Client-Side Row, Package & Duplicate Validation Preview */}
        <TabsContent value="csv" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileSpreadsheet className="h-4.5 w-4.5 text-primary" />
                CSV Voucher Upload &amp; Validation Preview
              </CardTitle>
              <CardDescription>
                Upload or paste a CSV with headers <code>username,password,package,batch_ref</code>.
                The username column may also be named <code>code</code>. Package
                can match a package ID or exact name (or set a default package below).
                Duplicates and invalid rows are flagged before submission.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="csv-file">Upload CSV file</Label>
                  <Input
                    id="csv-file"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileChange}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="csv-default-pkg">
                    Fallback package{' '}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Select
                    value={csvDefaultPackageId || 'none'}
                    onValueChange={(val) => setCsvDefaultPackageId(val === 'none' ? '' : val)}
                  >
                    <SelectTrigger id="csv-default-pkg">
                      <SelectValue placeholder="Use package column in CSV" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Use package column in CSV</SelectItem>
                      {packages.map((pkg) => (
                        <SelectItem key={pkg.id} value={pkg.id}>
                          {pkg.name} ({pkg.id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="csv-paste">Or paste CSV rows</Label>
                <Textarea
                  id="csv-paste"
                  rows={5}
                  className="font-mono text-xs"
                  placeholder={
                    'username,password,package,batch_ref\nINTECU-4H-4412-XK9P,pass4h,4h-campus-pass,BATCH-2026-12C\nINTECU-14D-8841-MN2Q,pass14d,14d-student-pass,BATCH-2026-12C'
                  }
                  value={csvRawText}
                  onChange={(e) => setCsvRawText(e.target.value)}
                />
              </div>

              {csvPreview && (
                <div className="space-y-4 border-t border-border pt-4">
                  {csvPreview.headerError ? (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertTitle>Invalid CSV format</AlertTitle>
                      <AlertDescription>{csvPreview.headerError}</AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">Total rows: {csvPreview.rows.length}</Badge>
                          <Badge variant="success">Valid: {csvPreview.validRows.length}</Badge>
                          <Badge
                            variant={csvPreview.invalidCount > 0 ? 'destructive' : 'secondary'}
                          >
                            Invalid: {csvPreview.invalidCount}
                          </Badge>
                          <Badge
                            variant={csvPreview.duplicateCount > 0 ? 'warning' : 'secondary'}
                          >
                            Duplicates: {csvPreview.duplicateCount}
                          </Badge>
                        </div>

                        <Button
                          type="button"
                          disabled={csvPreview.validRows.length === 0 || uploadMutation.isPending}
                          onClick={handleCsvSubmit}
                        >
                          {uploadMutation.isPending ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4" />
                              Submit {csvPreview.validRows.length} valid row(s)
                            </>
                          )}
                        </Button>
                      </div>

                      <div className="overflow-hidden rounded-md border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Row</TableHead>
                              <TableHead>Username</TableHead>
                              <TableHead>Password</TableHead>
                              <TableHead>Matched Package</TableHead>
                              <TableHead>Validation</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {csvPreview.rows.slice(0, 50).map((row) => (
                              <TableRow
                                key={`${row.rowNumber}-${row.rawUsername}`}
                                className={row.isValid ? '' : 'bg-red-50/40'}
                              >
                                <TableCell className="font-mono text-xs text-muted-foreground">
                                  #{row.rowNumber}
                                </TableCell>
                                <TableCell className="font-mono text-xs font-medium text-navy">
                                  {row.rawUsername || '—'}
                                </TableCell>
                                <TableCell className="text-xs">
                                  {row.hasPassword ? (
                                    <span className="font-mono text-muted-foreground">••••••••</span>
                                  ) : (
                                    <span className="font-medium text-destructive">Missing</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-xs">
                                  {row.matchedPackage ? (
                                    <span className="font-medium text-navy">
                                      {row.matchedPackage.name}
                                    </span>
                                  ) : (
                                    <span className="text-destructive">
                                      {row.rawPackage || '(unmatched)'}
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {row.isValid ? (
                                    <Badge variant="success">Ready</Badge>
                                  ) : (
                                    <div className="space-y-0.5 text-xs text-destructive">
                                      {row.errors.map((err) => (
                                        <p key={err}>{err}</p>
                                      ))}
                                    </div>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      {csvPreview.rows.length > 50 && (
                        <p className="text-xs text-muted-foreground">
                          Showing first 50 rows of {csvPreview.rows.length}. All{' '}
                          {csvPreview.validRows.length} valid rows will be submitted.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
