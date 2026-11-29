export type TransactionType = 'sale' | 'purchase' | 'payment_in' | 'payment_out'

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'credit'

export type VoiceSessionState = 'idle' | 'listening' | 'processing' | 'error'

export interface PageMetadata {
  title: string
  subtitle: string
}

export type DashboardPeriod = 'today' | 'yesterday' | 'week'

export type SummaryMetricId =
  | 'sales'
  | 'expenses'
  | 'collections'
  | 'outstanding'

export type TrendDirection = 'up' | 'down' | 'neutral'

export interface SummaryMetric {
  id: SummaryMetricId
  label: string
  amount: number
  changePercent: number
  comparisonLabel: string
  trend: TrendDirection
  isPositiveGood: boolean
  helperText: string
}

export interface DailyPerformancePoint {
  day: string
  fullDate: string
  sales: number
  expenses: number
}

export type DashboardTransactionCategory = 'Sale' | 'Expense' | 'Collection'

export type TransactionStatus = 'Paid' | 'Pending' | 'Recorded'

export interface DashboardTransaction {
  id: string
  customerName: string
  type: DashboardTransactionCategory
  paymentMethod: string
  dateTime: string
  amount: number
  status: TransactionStatus
  periodBucket: 'today' | 'yesterday' | 'earlier'
}

export type DueStatus = 'overdue' | 'due_today' | 'upcoming'

export interface PendingPaymentItem {
  id: string
  customerName: string
  phoneLabel: string
  amount: number
  dueText: string
  dueStatus: DueStatus
  invoiceCount: number
}

export interface DashboardData {
  summaryMetrics: SummaryMetric[]
  performanceSeries: DailyPerformancePoint[]
  recentTransactions: DashboardTransaction[]
  pendingPayments: PendingPaymentItem[]
}

/**
 * Async service boundary for read-only Dashboard data loading.
 * Replace `demoDashboardService` with Dinesh's Supabase/backend implementation later.
 */
export interface DashboardService {
  getDashboardData: (period: DashboardPeriod) => Promise<DashboardData>
}
