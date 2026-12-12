import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Package, Pencil, Plus, X } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/StateViews'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, formatNaira, koboToNairaInput, parseNairaToKobo } from '@/lib/format'
import { slugifyPackageName } from '@/lib/utils'
import { adminService } from '@/services'
import type { VoucherPackage } from '@/types'

const packageFormSchema = z.object({
  id: z.string().trim(),
  name: z.string().trim().min(2, 'Package name is required.'),
  dataAllowanceLabel: z
    .string()
    .trim()
    .min(1, 'Access type label is required (e.g. Straight Access).'),
  validityLabel: z.string().trim().min(1, 'Duration label is required (e.g. 14 Days).'),
  priceNaira: z
    .string()
    .trim()
    .refine((val) => parseNairaToKobo(val) !== null, 'Enter a valid price greater than ₦0.'),
  description: z.string().trim(),
  isActive: z.boolean(),
})

type PackageFormValues = z.infer<typeof packageFormSchema>

export function AdminPackagesPage() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPackage, setEditingPackage] = useState<VoucherPackage | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ variant: 'success' | 'destructive'; message: string } | null>(
    null,
  )
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const {
    data: packages,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-packages'],
    queryFn: () => adminService.listAllPackages(),
  })

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<PackageFormValues>({
    resolver: zodResolver(packageFormSchema),
    defaultValues: {
      id: '',
      name: '',
      dataAllowanceLabel: 'Straight Access',
      validityLabel: '',
      priceNaira: '',
      description: '',
      isActive: true,
    },
  })

  const invalidatePackageCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-packages'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'packages'] }),
      queryClient.invalidateQueries({ queryKey: ['packages'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }),
    ])
  }

  const saveMutation = useMutation({
    mutationFn: (values: PackageFormValues) => {
      const priceKobo = parseNairaToKobo(values.priceNaira)
      if (priceKobo === null) {
        throw new Error('Enter a valid price greater than ₦0.')
      }

      if (editingPackage) {
        return adminService.updatePackage({
          id: editingPackage.id,
          name: values.name,
          dataAllowanceLabel: values.dataAllowanceLabel,
          validityLabel: values.validityLabel,
          description: values.description,
          priceKobo,
          isActive: values.isActive,
        })
      }

      const resolvedId = values.id.trim() || slugifyPackageName(values.name)
      return adminService.createPackage({
        id: resolvedId,
        name: values.name,
        dataAllowanceLabel: values.dataAllowanceLabel,
        validityLabel: values.validityLabel,
        description: values.description,
        priceKobo,
        isActive: values.isActive,
      })
    },
    onSuccess: async (saved) => {
      const wasEditing = Boolean(editingPackage)
      setDialogOpen(false)
      setEditingPackage(null)
      setFormError(null)
      setBanner({
        variant: 'success',
        message: wasEditing
          ? `Package "${saved.name}" updated.`
          : `Package "${saved.name}" (${saved.id}) created.`,
      })
      await invalidatePackageCaches()
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : 'Unable to save package.'
      setFormError(message)
      setBanner({ variant: 'destructive', message })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminService.togglePackageStatus(id, isActive),
    onMutate: ({ id }) => {
      setTogglingId(id)
      setBanner(null)
    },
    onSuccess: async (updated) => {
      setBanner({
        variant: 'success',
        message: `"${updated.name}" is now ${updated.isActive ? 'Active' : 'Inactive'}.`,
      })
      await invalidatePackageCaches()
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : 'Unable to update package status.'
      setBanner({ variant: 'destructive', message })
    },
    onSettled: () => {
      setTogglingId(null)
    },
  })

  const openCreateDialog = () => {
    setEditingPackage(null)
    setFormError(null)
    reset({
      id: '',
      name: '',
      dataAllowanceLabel: 'Straight Access',
      validityLabel: '',
      priceNaira: '',
      description: '',
      isActive: true,
    })
    setDialogOpen(true)
  }

  const openEditDialog = (pkg: VoucherPackage) => {
    setEditingPackage(pkg)
    setFormError(null)
    reset({
      id: pkg.id,
      name: pkg.name,
      dataAllowanceLabel: pkg.dataAllowanceLabel,
      validityLabel: pkg.validityLabel,
      priceNaira: koboToNairaInput(pkg.priceKobo),
      description: pkg.description,
      isActive: pkg.isActive,
    })
    setDialogOpen(true)
  }

  const handleFormSubmit = (values: PackageFormValues) => {
    setFormError(null)

    if (!editingPackage) {
      const manualId = values.id.trim()
      if (manualId && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manualId)) {
        setError('id', {
          type: 'manual',
          message: 'Use lowercase letters, numbers, and single hyphens only (e.g. 4h-campus-pass).',
        })
        return
      }
      const resolvedSlug = manualId || slugifyPackageName(values.name)
      if (!resolvedSlug) {
        setError('id', {
          type: 'manual',
          message: 'Provide a lowercase slug or include letters/numbers in the package name.',
        })
        return
      }
    }

    saveMutation.mutate(values)
  }

  const watchedName = watch('name')
  const watchedId = watch('id')
  const autoSlugPreview = !editingPackage ? slugifyPackageName(watchedName ?? '') : ''

  return (
    <div className="space-y-6">
      <PageHeader
        title="Packages Management"
        description="Create, edit, and activate or deactivate INTECU voucher packages. Prices are persisted as integer kobo."
        actions={
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            New package
          </Button>
        }
      />

      {banner && (
        <Alert variant={banner.variant} className="pr-10">
          {banner.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <AlertDescription>{banner.message}</AlertDescription>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="absolute right-3 top-3 rounded p-0.5 opacity-70 transition-opacity hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </Alert>
      )}

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : isError ? (
        <ErrorStateCard
          title="Could not load packages"
          error={error}
          fallbackMessage="Unable to load the packages list right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Admin Overview',
            to: '/admin',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (packages ?? []).length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No packages yet"
          description="Create your first INTECU internet voucher package to make it available in the catalog."
          action={
            <Button size="sm" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              New package
            </Button>
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package</TableHead>
                  <TableHead>Access Type</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(packages ?? []).map((pkg) => (
                  <TableRow key={pkg.id}>
                    <TableCell>
                      <p className="font-semibold text-navy">{pkg.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{pkg.id}</p>
                    </TableCell>
                    <TableCell>{pkg.dataAllowanceLabel}</TableCell>
                    <TableCell>{pkg.validityLabel}</TableCell>
                    <TableCell className="tabular-nums font-semibold text-navy">
                      {formatNaira(pkg.priceKobo)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Switch
                          checked={pkg.isActive}
                          disabled={toggleMutation.isPending && togglingId === pkg.id}
                          aria-label={`Toggle ${pkg.name} active status`}
                          onCheckedChange={(checked) =>
                            toggleMutation.mutate({ id: pkg.id, isActive: checked })
                          }
                        />
                        <Badge variant={pkg.isActive ? 'success' : 'secondary'}>
                          {pkg.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(pkg.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditDialog(pkg)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPackage ? 'Edit package' : 'Create voucher package'}</DialogTitle>
            <DialogDescription>
              Authoritative package prices are converted from Naira to integer kobo and saved
              directly to the packages catalog.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
            {formError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pkg-name">Package name</Label>
                <Input id="pkg-name" placeholder="14-Day Student Pass" {...register('name')} />
                {errors.name && (
                  <p className="text-xs font-medium text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pkg-id">
                  Package ID{' '}
                  {!editingPackage && (
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  )}
                </Label>
                <Input
                  id="pkg-id"
                  placeholder={autoSlugPreview || '14d-student-pass'}
                  disabled={Boolean(editingPackage)}
                  {...register('id')}
                />
                {!editingPackage && !watchedId?.trim() && autoSlugPreview && !errors.id && (
                  <p className="text-xs text-muted-foreground">
                    Auto-generated slug: <code className="font-mono">{autoSlugPreview}</code>
                  </p>
                )}
                {errors.id && (
                  <p className="text-xs font-medium text-destructive">{errors.id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pkg-allowance">Access type</Label>
                <Input
                  id="pkg-allowance"
                  placeholder="Straight Access"
                  {...register('dataAllowanceLabel')}
                />
                {errors.dataAllowanceLabel && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.dataAllowanceLabel.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pkg-validity">Duration</Label>
                <Input id="pkg-validity" placeholder="14 Days" {...register('validityLabel')} />
                {errors.validityLabel && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.validityLabel.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="pkg-price">Price (NGN)</Label>
                <Input
                  id="pkg-price"
                  inputMode="decimal"
                  placeholder="500"
                  {...register('priceNaira')}
                />
                {errors.priceNaira && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.priceNaira.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg-desc">Description</Label>
              <Textarea
                id="pkg-desc"
                placeholder="Describe who this campus internet plan is best suited for."
                {...register('description')}
              />
              {errors.description && (
                <p className="text-xs font-medium text-destructive">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-surface-subtle/60 px-3.5 py-2.5">
              <div>
                <p className="text-sm font-medium text-navy">Active in student catalog</p>
                <p className="text-xs text-muted-foreground">
                  Inactive packages cannot be purchased at checkout.
                </p>
              </div>
              <Switch
                checked={watch('isActive')}
                onCheckedChange={(checked) => setValue('isActive', checked)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saveMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : editingPackage ? (
                  'Save changes'
                ) : (
                  'Create package'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
