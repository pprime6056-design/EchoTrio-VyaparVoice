import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatINR } from '../../services'
import type {
  DashboardPeriod,
  DashboardTransaction,
  DashboardTransactionCategory,
  TransactionStatus,
} from '../../types'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'
import type { BadgeVariant } from '../ui'

export interface RecentTransactionsCardProps {
  transactions: readonly DashboardTransaction[]
  period?: DashboardPeriod
}

type CategoryFilter = 'All' | DashboardTransactionCategory

const FILTER_OPTIONS: readonly CategoryFilter[] = [
  'All',
  'Sale',
  'Collection',
  'Expense',
] as const

const STATUS_BADGE_MAP: Record<TransactionStatus, BadgeVariant> = {
  Paid: 'emerald',
  Pending: 'amber',
  Recorded: 'navy',
}

const PERIOD_DESCRIPTION_MAP: Record<DashboardPeriod, string> = {
  today: "Today's counter bills, collections, and shop expenses (illustrative)",
  yesterday:
    "Yesterday's counter bills, collections, and shop expenses (illustrative)",
  week: 'Last 7 days of bills, collections, and shop expenses (illustrative)',
}

export function RecentTransactionsCard({
  transactions,
  period = 'week',
}: RecentTransactionsCardProps) {
  const [selectedFilter, setSelectedFilter] = useState<CategoryFilter>('All')

  const periodTransactions =
    period === 'week'
      ? transactions
      : transactions.filter((txn) => txn.periodBucket === period)

  const filteredTransactions =
    selectedFilter === 'All'
      ? periodTransactions
      : periodTransactions.filter((txn) => txn.type === selectedFilter)

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>{PERIOD_DESCRIPTION_MAP[period]}</CardDescription>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          <div
            role="group"
            aria-label="Filter recent transactions"
            className="inline-flex max-w-full flex-wrap items-center rounded-lg border border-border bg-canvas p-0.5"
          >
            {FILTER_OPTIONS.map((option) => {
              const isSelected = selectedFilter === option

              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSelectedFilter(option)}
                  aria-pressed={isSelected}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-surface text-navy-900 shadow-xs'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {option}
                </button>
              )
            })}
          </div>

          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-navy-900 transition-colors hover:bg-navy-50 hover:text-emerald-700"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent>
        {filteredTransactions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-canvas/50 py-8 text-center text-sm text-ink-secondary">
            No {selectedFilter.toLowerCase()} transactions recorded for this
            period.
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-semibold text-ink-muted uppercase">
                    <th className="py-2.5 pr-4 font-medium">Txn ID</th>
                    <th className="px-4 py-2.5 font-medium">Customer</th>
                    <th className="px-4 py-2.5 font-medium">Type</th>
                    <th className="px-4 py-2.5 font-medium">Date &amp; Time</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      Amount
                    </th>
                    <th className="py-2.5 pl-4 text-right font-medium">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredTransactions.map((txn) => (
                    <tr
                      key={txn.id}
                      className="transition-colors hover:bg-canvas/80"
                    >
                      <td className="py-3.5 pr-4 font-mono text-xs font-medium text-navy-900">
                        {txn.id}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ink-primary">
                          {txn.customerName}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {txn.paymentMethod}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-ink-secondary">
                        {txn.type}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary tabular-nums">
                        {txn.dateTime}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-semibold tabular-nums ${
                          txn.type === 'Expense'
                            ? 'text-ink-primary'
                            : 'text-emerald-700'
                        }`}
                      >
                        {txn.type === 'Expense' ? '-' : '+'}
                        {formatINR(txn.amount)}
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <Badge variant={STATUS_BADGE_MAP[txn.status]}>
                          {txn.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked List */}
            <div className="divide-y divide-border/70 md:hidden">
              {filteredTransactions.map((txn) => (
                <div
                  key={txn.id}
                  className="space-y-2 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {txn.customerName}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">
                        {txn.id} · {txn.type} · {txn.paymentMethod}
                      </p>
                    </div>
                    <p
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        txn.type === 'Expense'
                          ? 'text-ink-primary'
                          : 'text-emerald-700'
                      }`}
                    >
                      {txn.type === 'Expense' ? '-' : '+'}
                      {formatINR(txn.amount)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span>{txn.dateTime}</span>
                    <Badge variant={STATUS_BADGE_MAP[txn.status]}>
                      {txn.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
