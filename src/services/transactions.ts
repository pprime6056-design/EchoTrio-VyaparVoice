import type {
  TransactionDatePeriod,
  TransactionRecord,
  TransactionSummaryTotals,
  TransactionTypeCounts,
  TransactionTypeFilter,
} from '../types/index.ts'

export function matchesTransactionPeriod(
  record: TransactionRecord,
  period: TransactionDatePeriod,
): boolean {
  if (period === 'all') return true
  if (period === 'today') return record.periodBucket === 'today'
  if (period === 'yesterday') return record.periodBucket === 'yesterday'
  return (
    record.periodBucket === 'today' ||
    record.periodBucket === 'yesterday' ||
    record.periodBucket === 'last_7_days'
  )
}

export function matchesTransactionSearch(
  record: TransactionRecord,
  query: string,
): boolean {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) return true

  return (
    record.id.toLowerCase().includes(trimmed) ||
    record.partyName.toLowerCase().includes(trimmed) ||
    record.description.toLowerCase().includes(trimmed) ||
    record.type.toLowerCase().includes(trimmed) ||
    (record.paymentMethod?.toLowerCase().includes(trimmed) ?? false)
  )
}

export function computeTransactionTypeCounts(
  records: readonly TransactionRecord[],
): TransactionTypeCounts {
  return records.reduce<TransactionTypeCounts>(
    (counts, record) => {
      counts.All += 1
      counts[record.type] += 1
      return counts
    },
    {
      All: 0,
      Sale: 0,
      'Credit Sale': 0,
      Payment: 0,
      Expense: 0,
    },
  )
}

export function filterTransactions(
  records: readonly TransactionRecord[],
  options: {
    searchQuery: string
    period: TransactionDatePeriod
    typeFilter: TransactionTypeFilter
  },
): TransactionRecord[] {
  return records.filter((record) => {
    if (!matchesTransactionPeriod(record, options.period)) {
      return false
    }
    if (
      options.typeFilter !== 'All' &&
      record.type !== options.typeFilter
    ) {
      return false
    }
    return matchesTransactionSearch(record, options.searchQuery)
  })
}

export function computeTransactionSummary(
  records: readonly TransactionRecord[],
): TransactionSummaryTotals {
  return records.reduce<TransactionSummaryTotals>(
    (totals, record) => {
      totals.totalCount += 1
      if (record.type === 'Sale') {
        totals.salesTotal += record.amount
      } else if (record.type === 'Credit Sale') {
        totals.creditSalesTotal += record.amount
      } else if (record.type === 'Payment') {
        totals.paymentsTotal += record.amount
      } else if (record.type === 'Expense') {
        totals.expensesTotal += record.amount
      }
      return totals
    },
    {
      totalCount: 0,
      salesTotal: 0,
      creditSalesTotal: 0,
      paymentsTotal: 0,
      expensesTotal: 0,
    },
  )
}
