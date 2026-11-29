export type TransactionHistoryType =
  | 'Sale'
  | 'Credit Sale'
  | 'Payment'
  | 'Expense'

export type TransactionTypeFilter = 'All' | TransactionHistoryType

export type TransactionDatePeriod =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last_7_days'

export type TransactionEntryStatus = 'Paid' | 'Pending' | 'Recorded'

export type TransactionPeriodBucket =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'earlier'

export interface TransactionRecord {
  id: string
  date: string
  time: string
  partyName: string
  type: TransactionHistoryType
  description: string
  paymentMethod?: string
  amount: number
  status: TransactionEntryStatus
  periodBucket: TransactionPeriodBucket
}

export interface TransactionTypeCounts {
  All: number
  Sale: number
  'Credit Sale': number
  Payment: number
  Expense: number
}

export interface TransactionSummaryTotals {
  totalCount: number
  salesTotal: number
  creditSalesTotal: number
  paymentsTotal: number
  expensesTotal: number
}

/**
 * Async service boundary for read-only transaction history loading.
 * Replace `demoTransactionsService` with Dinesh's Supabase/backend implementation later.
 */
export interface TransactionsService {
  listTransactions: () => Promise<TransactionRecord[]>
}
