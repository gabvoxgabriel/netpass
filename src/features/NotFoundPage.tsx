import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function NotFoundPage() {
  return (
    <div className="container flex min-h-[65vh] items-center justify-center py-12">
      <Card className="w-full max-w-md text-center">
        <CardContent className="flex flex-col items-center p-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-navy">
            <Compass className="h-6 w-6" />
          </div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
            404
          </p>
          <h1 className="mt-1 text-xl font-bold text-navy">Page not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The NETPASS page you requested does not exist or may have moved.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                Back to Home
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/packages">Browse Packages</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
