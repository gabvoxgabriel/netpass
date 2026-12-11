import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { ErrorStateCard } from '@/components/ErrorStateCard'
import { PageHeader } from '@/components/PageHeader'
import { RoleBadge } from '@/components/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateTime } from '@/lib/format'
import { adminService } from '@/services'

const settingsSchema = z.object({
  checkoutEnabled: z.boolean(),
  lowStockThreshold: z.coerce.number().int().min(1, 'Minimum threshold is 1.').max(1000),
  supportDeskLocation: z.string().trim().min(4, 'Enter the campus support desk location.'),
  supportHours: z.string().trim().min(4, 'Enter operating support hours.'),
  operationalNotice: z.string().trim().max(500, 'Operational note is too long.'),
})

type SettingsFormValues = z.infer<typeof settingsSchema>

export function AdminSettingsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const {
    data: settings,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.getOperationalSettings(),
  })

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      checkoutEnabled: true,
      lowStockThreshold: 10,
      supportDeskLocation: '',
      supportHours: '',
      operationalNotice: '',
    },
  })

  useEffect(() => {
    if (settings) {
      reset({
        checkoutEnabled: settings.checkoutEnabled,
        lowStockThreshold: settings.lowStockThreshold,
        supportDeskLocation: settings.supportDeskLocation,
        supportHours: settings.supportHours,
        operationalNotice: settings.operationalNotice,
      })
    }
  }, [settings, reset])

  const updateMutation = useMutation({
    mutationFn: (values: SettingsFormValues) => adminService.updateOperationalSettings(values),
    onSuccess: (updated) => {
      setSaveError(null)
      setSavedNotice(`Operational settings updated (${formatDateTime(updated.updatedAt)}).`)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] })
    },
    onError: (err) => {
      setSavedNotice(null)
      setSaveError(err instanceof Error ? err.message : 'Unable to save settings.')
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Settings"
        description="Restricted administrative configuration and internal operational notes."
        badge={user ? <RoleBadge role={user.role} /> : undefined}
      />

      <Alert variant="info">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Server-enforced security boundaries</AlertTitle>
        <AlertDescription>
          Payment gateway secrets, Supabase service role credentials, and user role assignments are
          managed exclusively on the backend and are never configurable from the browser.
        </AlertDescription>
      </Alert>

      {isLoading ? (
        <Skeleton className="h-72 w-full rounded-lg" />
      ) : isError ? (
        <ErrorStateCard
          title="Could not load settings"
          error={error}
          fallbackMessage="Unable to load operational settings right now."
          onRetry={() => refetch()}
          isRetrying={isFetching}
          secondaryAction={{
            label: 'Back to Admin Overview',
            to: '/admin',
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      ) : (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base">Campus Operations Configuration</CardTitle>
            <CardDescription>
              Last updated: {formatDateTime(settings?.updatedAt)}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((values) => updateMutation.mutate(values))}
              className="space-y-5"
              noValidate
            >
              {savedNotice && (
                <Alert variant="success">
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>{savedNotice}</AlertDescription>
                </Alert>
              )}

              {saveError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{saveError}</AlertDescription>
                </Alert>
              )}

              <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-surface-subtle/60 p-4">
                <div>
                  <p className="text-sm font-medium text-navy">Allow student checkout</p>
                  <p className="text-xs text-muted-foreground">
                    Temporarily pause new checkout sessions during INTECU maintenance windows.
                  </p>
                </div>
                <Switch
                  checked={watch('checkoutEnabled')}
                  onCheckedChange={(checked) => setValue('checkoutEnabled', checked)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="low-stock">Low stock warning threshold</Label>
                <Input
                  id="low-stock"
                  type="number"
                  min={1}
                  max={1000}
                  {...register('lowStockThreshold')}
                />
                {errors.lowStockThreshold && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.lowStockThreshold.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="support-loc">Campus support desk location</Label>
                <Input id="support-loc" {...register('supportDeskLocation')} />
                {errors.supportDeskLocation && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.supportDeskLocation.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="support-hours">Support desk hours</Label>
                <Input id="support-hours" {...register('supportHours')} />
                {errors.supportHours && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.supportHours.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ops-note">Internal operational notes</Label>
                <Textarea id="ops-note" rows={4} {...register('operationalNotice')} />
                {errors.operationalNotice && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.operationalNotice.message}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving settings...
                  </>
                ) : (
                  'Save operational settings'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
