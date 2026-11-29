import { ArrowLeftRight, Calendar, Search, X } from 'lucide-react'
import {
  TRANSACTION_DATE_PERIODS,
  TRANSACTION_TYPE_FILTERS,
} from '../../data/transactions'
import { formatINR } from '../../services'
import type {
  TransactionDatePeriod,
  TransactionEntryStatus,
  TransactionHistoryType,
  TransactionRecord,
  TransactionTypeCounts,
  TransactionTypeFilter,
} from '../../types'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'
import type { BadgeVariant } from '../ui'

export interface TransactionHistoryCardProps {
  records: readonly TransactionRecord[]
  totalCount: number
  searchQuery: string
  selectedPeriod: TransactionDatePeriod
  selectedType: TransactionTypeFilter
  typeCounts: TransactionTypeCounts
  onSearchChange: (query: string) => void
  onPeriodChange: (period: TransactionDatePeriod) => void
  onTypeChange: (typeFilter: TransactionTypeFilter) => void
  onResetFilters: () => void
}

const STATUS_BADGE_MAP: Record<TransactionEntryStatus, BadgeVariant> = {
  Paid: 'emerald',
  Pending: 'amber',
  Recorded: 'navy',
}

const TYPE_BADGE_MAP: Record<TransactionHistoryType, BadgeVariant> = {
  Sale: 'navy',
  'Credit Sale': 'amber',
  Payment: 'emerald',
  Expense: 'neutral',
}

function formatTransactionAmount(record: TransactionRecord): {
  text: string
  colorClass: string
} {
  if (record.type === 'Expense') {
    return {
      text: `-${formatINR(record.amount)}`,
      colorClass: 'text-ink-primary',
    }
  }

  if (record.type === 'Credit Sale') {
    return {
      text: formatINR(record.amount),
      colorClass: 'text-navy-900',
    }
  }

  return {
    text: `+${formatINR(record.amount)}`,
    colorClass: 'text-emerald-700',
  }
}

export function TransactionHistoryCard({
  records,
  totalCount,
  searchQuery,
  selectedPeriod,
  selectedType,
  typeCounts,
  onSearchChange,
  onPeriodChange,
  onTypeChange,
  onResetFilters,
}: TransactionHistoryCardProps) {
  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedPeriod !== 'all' ||
    selectedType !== 'All'

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Transaction History</CardTitle>
            <CardDescription>
              Showing {records.length} of {totalCount} daybook entries
              (illustrative read-only demo data)
            </CardDescription>
          </div>
          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="self-start sm:self-auto"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </Button>
          ) : null}
        </div>

        {/* Search & Date Period Row */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <label htmlFor="transaction-search-input" className="sr-only">
              Search transactions by ID, party, or description
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="transaction-search-input"
              type="text"
              role="searchbox"
              inputMode="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search ID, party, or item..."
              className="h-10 w-full rounded-lg border border-border bg-canvas/60 pr-9 pl-9 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-navy-700 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            />
            {searchQuery.length > 0 ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear transaction search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-1 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Date Period Filter */}
          <div
            role="group"
            aria-label="Filter transactions by date period"
            className="grid w-full grid-cols-2 gap-1 rounded-lg border border-border bg-canvas p-1 sm:inline-flex sm:w-auto sm:flex-wrap"
          >
            {TRANSACTION_DATE_PERIODS.map((periodOption) => {
              const isSelected = selectedPeriod === periodOption.value

              return (
                <button
                  key={periodOption.value}
                  type="button"
                  onClick={() => onPeriodChange(periodOption.value)}
                  aria-pressed={isSelected}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 ${
                    isSelected
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-ink-secondary hover:bg-surface hover:text-ink-primary'
                  }`}
                >
                  {periodOption.value === 'all' ? (
                    <Calendar
                      className="h-3 w-3 shrink-0 opacity-80"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{periodOption.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Transaction Type Filter Tabs */}
        <div
          role="group"
          aria-label="Filter transactions by type"
          className="flex w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-canvas p-1"
        >
          {TRANSACTION_TYPE_FILTERS.map((typeOption) => {
            const isSelected = selectedType === typeOption

            return (
              <button
                key={typeOption}
                type="button"
                onClick={() => onTypeChange(typeOption)}
                aria-pressed={isSelected}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 sm:flex-none ${
                  isSelected
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'text-ink-secondary hover:bg-surface hover:text-ink-primary'
                }`}
              >
                <span>{typeOption}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                    isSelected
                      ? 'bg-white/15 text-white'
                      : 'bg-surface-muted text-ink-muted'
                  }`}
                >
                  {typeCounts[typeOption]}
                </span>
              </button>
            )
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/60 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-900">
              <ArrowLeftRight className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-ink-primary">
              No matching transactions found
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-muted">
              No daybook entries match
              {searchQuery.trim() ? ` "${searchQuery.trim()}"` : ''}
              {selectedType !== 'All' ? ` in ${selectedType}` : ''}
              {selectedPeriod !== 'all'
                ? ` for ${
                    TRANSACTION_DATE_PERIODS.find(
                      (p) => p.value === selectedPeriod,
                    )?.label ?? selectedPeriod
                  }`
                : ''}
              . Adjust your search or reset filters to view all demo entries.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={onResetFilters}
              className="mt-4"
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-semibold text-ink-muted uppercase">
                    <th className="py-2.5 pr-3 font-medium">Txn ID</th>
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">
                      Customer / Party
                    </th>
                    <th className="px-3 py-2.5 font-medium">Type</th>
                    <th className="px-3 py-2.5 font-medium">Description</th>
                    <th className="px-3 py-2.5 font-medium">Method</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Amount
                    </th>
                    <th className="py-2.5 pl-3 text-right font-medium">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {records.map((record) => {
                    const amountDisplay = formatTransactionAmount(record)

                    return (
                      <tr
                        key={record.id}
                        className="transition-colors hover:bg-canvas/80"
                      >
                        <td className="py-3.5 pr-3 font-mono text-xs font-medium whitespace-nowrap text-navy-900">
                          {record.id}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <p className="text-xs font-medium text-ink-primary tabular-nums">
                            {record.date}
                          </p>
                          <p className="text-[11px] text-ink-muted tabular-nums">
                            {record.time}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 font-medium text-ink-primary">
                          {record.partyName}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <Badge variant={TYPE_BADGE_MAP[record.type]}>
                            {record.type}
                          </Badge>
                        </td>

                        <td className="max-w-xs px-3 py-3.5 text-xs text-ink-secondary">
                          {record.description}
                        </td>

                        <td className="px-3 py-3.5 text-xs whitespace-nowrap text-ink-secondary">
                          {record.paymentMethod ?? '—'}
                        </td>

                        <td
                          className={`px-3 py-3.5 text-right font-display font-bold whitespace-nowrap tabular-nums ${amountDisplay.colorClass}`}
                        >
                          {amountDisplay.text}
                        </td>

                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <Badge variant={STATUS_BADGE_MAP[record.status]}>
                            {record.status}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Entries */}
            <div className="space-y-3 md:hidden">
              {records.map((record) => {
                const amountDisplay = formatTransactionAmount(record)

                return (
                  <div
                    key={record.id}
                    className="rounded-lg border border-border bg-canvas/50 p-4 transition-colors hover:bg-surface-muted/60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-primary">
                          {record.partyName}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
                          {record.id} · {record.date}, {record.time}
                        </p>
                      </div>

                      <p
                        className={`shrink-0 font-display text-sm font-bold tabular-nums ${amountDisplay.colorClass}`}
                      >
                        {amountDisplay.text}
                      </p>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                      {record.description}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={TYPE_BADGE_MAP[record.type]}>
                          {record.type}
                        </Badge>
                        {record.paymentMethod ? (
                          <span className="text-[11px] font-medium text-ink-muted">
                            via {record.paymentMethod}
                          </span>
                        ) : null}
                      </div>

                      <Badge variant={STATUS_BADGE_MAP[record.status]}>
                        {record.status}
                      </Badge>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        <p className="border-t border-border/70 pt-3 text-[11px] text-ink-muted">
          Demo data only — this read-only transaction history is illustrative and
          not connected to a live database.
        </p>
      </CardContent>
    </Card>
  )
}
