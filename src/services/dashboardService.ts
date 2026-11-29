import {
  PENDING_PAYMENTS,
  RECENT_TRANSACTIONS,
  SEVEN_DAY_PERFORMANCE,
  SUMMARY_METRICS_BY_PERIOD,
} from '../data/dashboard.ts'
import type {
  DashboardData,
  DashboardPeriod,
  DashboardService,
} from '../types/index.ts'

export interface DemoDashboardServiceOptions {
  latencyMs?: number
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/**
 * Creates a read-only in-memory demo implementation of `DashboardService`.
 * Returns cloned records so callers cannot mutate the underlying demo constants.
 */
export function createDemoDashboardService(
  options: DemoDashboardServiceOptions = {},
): DashboardService {
  const latencyMs = options.latencyMs ?? 150

  return {
    async getDashboardData(period: DashboardPeriod): Promise<DashboardData> {
      await delay(latencyMs)

      return {
        summaryMetrics: SUMMARY_METRICS_BY_PERIOD[period].map((metric) => ({
          ...metric,
        })),
        performanceSeries: SEVEN_DAY_PERFORMANCE.map((point) => ({
          ...point,
        })),
        recentTransactions: RECENT_TRANSACTIONS.map((txn) => ({ ...txn })),
        pendingPayments: PENDING_PAYMENTS.map((item) => ({ ...item })),
      }
    },
  }
}

export const demoDashboardService: DashboardService =
  createDemoDashboardService()
