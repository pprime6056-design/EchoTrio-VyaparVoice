import { AlertCircle, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  BusinessPerformanceChart,
  DashboardHeader,
  PendingPaymentsCard,
  RecentTransactionsCard,
  SummaryCard,
} from '../components/dashboard'
import { Button, Card, CardContent } from '../components/ui'
import { demoDashboardService } from '../services'
import type {
  DashboardData,
  DashboardPeriod,
  DashboardService,
} from '../types'

export interface DashboardPageProps {
  service?: DashboardService
}

export function DashboardPage({
  service = demoDashboardService,
}: DashboardPageProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('today')
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const fetchDashboard = async () => {
      try {
        const data = await service.getDashboardData(period)
        if (cancelled) return
        setDashboardData(data)
        setLoadError(null)
      } catch (error) {
        if (cancelled) return
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load dashboard overview.',
        )
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void fetchDashboard()

    return () => {
      cancelled = true
    }
  }, [service, period])

  const handlePeriodChange = (nextPeriod: DashboardPeriod) => {
    if (nextPeriod === period && !loadError) return
    setIsLoading(true)
    setLoadError(null)
    setPeriod(nextPeriod)
  }

  const handleRetryLoad = async () => {
    setIsLoading(true)
    setLoadError(null)

    try {
      const data = await service.getDashboardData(period)
      if (!isMountedRef.current) return
      setDashboardData(data)
    } catch (error) {
      if (!isMountedRef.current) return
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load dashboard overview.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false)
      }
    }
  }

  return (
    <div className="space-y-6">
      <DashboardHeader period={period} onPeriodChange={handlePeriodChange} />

      {isLoading && !dashboardData ? (
        <>
          <section aria-label="Loading financial summary">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((slot) => (
                <Card key={slot} className="p-5">
                  <div className="animate-pulse space-y-3">
                    <div className="h-3 w-28 rounded bg-surface-muted" />
                    <div className="h-7 w-24 rounded bg-surface-muted" />
                    <div className="h-4 w-36 rounded bg-surface-muted" />
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section aria-label="Loading dashboard details">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <Loader2
                  className="h-7 w-7 animate-spin text-navy-700"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Loading dashboard overview...
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Preparing illustrative shop metrics via DashboardService.
                </p>
              </CardContent>
            </Card>
          </section>
        </>
      ) : loadError ? (
        <section aria-label="Dashboard load error">
          <Card className="border-rose-200">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-ink-primary">
                Unable to load dashboard
              </h2>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                {loadError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  void handleRetryLoad()
                }}
                className="mt-4"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        </section>
      ) : dashboardData ? (
        <>
          <section aria-label="Financial summary">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {dashboardData.summaryMetrics.map((metric) => (
                <SummaryCard key={metric.id} metric={metric} />
              ))}
            </div>
          </section>

          <section
            aria-label="Business performance and pending payments"
            className="grid grid-cols-1 gap-6 xl:grid-cols-12"
          >
            <div className="xl:col-span-8">
              <BusinessPerformanceChart
                data={dashboardData.performanceSeries}
              />
            </div>
            <div className="xl:col-span-4">
              <PendingPaymentsCard payments={dashboardData.pendingPayments} />
            </div>
          </section>

          <section aria-label="Recent transactions">
            <RecentTransactionsCard
              transactions={dashboardData.recentTransactions}
              period={period}
            />
          </section>
        </>
      ) : null}
    </div>
  )
}
