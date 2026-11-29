import { useState } from 'react'
import {
  BusinessPerformanceChart,
  DashboardHeader,
  PendingPaymentsCard,
  RecentTransactionsCard,
  SummaryCard,
} from '../components/dashboard'
import {
  PENDING_PAYMENTS,
  RECENT_TRANSACTIONS,
  SEVEN_DAY_PERFORMANCE,
  SUMMARY_METRICS_BY_PERIOD,
} from '../data/dashboard'
import type { DashboardPeriod } from '../types'

export function DashboardPage() {
  const [period, setPeriod] = useState<DashboardPeriod>('today')
  const summaryMetrics = SUMMARY_METRICS_BY_PERIOD[period]

  return (
    <div className="space-y-6">
      <DashboardHeader period={period} onPeriodChange={setPeriod} />

      <section aria-label="Financial summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryMetrics.map((metric) => (
            <SummaryCard key={metric.id} metric={metric} />
          ))}
        </div>
      </section>

      <section
        aria-label="Business performance and pending payments"
        className="grid grid-cols-1 gap-6 xl:grid-cols-12"
      >
        <div className="xl:col-span-8">
          <BusinessPerformanceChart data={SEVEN_DAY_PERFORMANCE} />
        </div>
        <div className="xl:col-span-4">
          <PendingPaymentsCard payments={PENDING_PAYMENTS} />
        </div>
      </section>

      <section aria-label="Recent transactions">
        <RecentTransactionsCard
          transactions={RECENT_TRANSACTIONS}
          period={period}
        />
      </section>
    </div>
  )
}
