import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PENDING_PAYMENTS,
  RECENT_TRANSACTIONS,
  SEVEN_DAY_PERFORMANCE,
  SUMMARY_METRICS_BY_PERIOD,
} from '../src/data/dashboard.ts'
import { createDemoDashboardService } from '../src/services/dashboardService.ts'

test('demo DashboardService loads period-specific summary metrics, chart data, transactions, and pending payments', async () => {
  const service = createDemoDashboardService({ latencyMs: 0 })

  const todayData = await service.getDashboardData('today')
  assert.equal(todayData.summaryMetrics.length, 4)
  assert.equal(todayData.summaryMetrics[0].label, "Today's Sales")
  assert.equal(todayData.summaryMetrics[0].amount, 54850)
  assert.equal(todayData.summaryMetrics[3].amount, 128450)
  assert.equal(todayData.performanceSeries.length, SEVEN_DAY_PERFORMANCE.length)
  assert.equal(todayData.recentTransactions.length, RECENT_TRANSACTIONS.length)
  assert.equal(todayData.pendingPayments.length, PENDING_PAYMENTS.length)

  const yesterdayData = await service.getDashboardData('yesterday')
  assert.equal(yesterdayData.summaryMetrics[0].label, "Yesterday's Sales")
  assert.equal(
    yesterdayData.summaryMetrics[0].amount,
    SUMMARY_METRICS_BY_PERIOD.yesterday[0].amount,
  )

  const weekData = await service.getDashboardData('week')
  assert.equal(weekData.summaryMetrics[0].label, '7-Day Sales')
  assert.equal(
    weekData.summaryMetrics[0].amount,
    SUMMARY_METRICS_BY_PERIOD.week[0].amount,
  )
})

test('demo DashboardService returns cloned records so caller mutations do not affect demo constants', async () => {
  const service = createDemoDashboardService({ latencyMs: 0 })
  const data = await service.getDashboardData('today')

  data.summaryMetrics[0].amount = 999999
  data.performanceSeries[0].sales = 1
  data.recentTransactions[0].customerName = 'Mutated Customer'
  data.pendingPayments[0].amount = 0

  const reloaded = await service.getDashboardData('today')
  assert.equal(reloaded.summaryMetrics[0].amount, 54850)
  assert.equal(reloaded.performanceSeries[0].sales, 42300)
  assert.equal(
    reloaded.recentTransactions[0].customerName,
    'Sharma Kirana Store',
  )
  assert.equal(reloaded.pendingPayments[0].amount, 34500)
})
