import { ChevronRight, Phone, Search, Users, X } from 'lucide-react'
import { CUSTOMER_STATUS_FILTERS } from '../../data/customers'
import { formatINR } from '../../services'
import type {
  CustomerFilterStatus,
  CustomerRecord,
  CustomerStatus,
  CustomerStatusCounts,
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

export interface CustomerDirectoryCardProps {
  customers: readonly CustomerRecord[]
  totalCount: number
  searchQuery: string
  selectedStatus: CustomerFilterStatus
  selectedCustomerId?: string | null
  statusCounts: CustomerStatusCounts
  onSearchChange: (query: string) => void
  onStatusChange: (status: CustomerFilterStatus) => void
  onSelectCustomer: (customer: CustomerRecord) => void
  onResetFilters: () => void
}

const STATUS_BADGE_MAP: Record<CustomerStatus, BadgeVariant> = {
  Overdue: 'rose',
  Pending: 'amber',
  Settled: 'emerald',
}

const STATUS_DOT_MAP: Record<CustomerStatus, string> = {
  Overdue: 'bg-rose-500',
  Pending: 'bg-amber-500',
  Settled: 'bg-emerald-500',
}

export function CustomerDirectoryCard({
  customers,
  totalCount,
  searchQuery,
  selectedStatus,
  selectedCustomerId = null,
  statusCounts,
  onSearchChange,
  onStatusChange,
  onSelectCustomer,
  onResetFilters,
}: CustomerDirectoryCardProps) {
  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedStatus !== 'All'

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Customer Directory</CardTitle>
            <CardDescription>
              Showing {customers.length} of {totalCount} party accounts
              (illustrative demo data · select a customer to view ledger)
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

        {/* Search & Status Filter Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <label htmlFor="customer-search-input" className="sr-only">
              Search customers by name or phone number
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="customer-search-input"
              type="text"
              role="searchbox"
              inputMode="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by customer name or phone..."
              className="h-10 w-full rounded-lg border border-border bg-canvas/60 pr-9 pl-9 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-navy-700 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            />
            {searchQuery.length > 0 ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-1 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter customers by payment status"
            className="flex w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-canvas p-1 lg:w-auto"
          >
            {CUSTOMER_STATUS_FILTERS.map((statusOption) => {
              const isSelected = selectedStatus === statusOption

              return (
                <button
                  key={statusOption}
                  type="button"
                  onClick={() => onStatusChange(statusOption)}
                  aria-pressed={isSelected}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 lg:flex-none ${
                    isSelected
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-ink-secondary hover:bg-surface hover:text-ink-primary'
                  }`}
                >
                  <span>{statusOption}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {statusCounts[statusOption]}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {customers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/60 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-900">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-ink-primary">
              No matching customers found
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-muted">
              No customer records match
              {searchQuery.trim() ? ` "${searchQuery.trim()}"` : ''}
              {selectedStatus !== 'All'
                ? ` with status "${selectedStatus}"`
                : ''}
              . Try adjusting your search or status filter.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={onResetFilters}
              className="mt-4"
            >
              Show All Customers
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-semibold text-ink-muted uppercase">
                    <th className="py-2.5 pr-4 font-medium">Customer</th>
                    <th className="px-4 py-2.5 font-medium">Phone</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      Outstanding
                    </th>
                    <th className="px-4 py-2.5 font-medium">
                      Last Transaction
                    </th>
                    <th className="py-2.5 pl-4 text-right font-medium">
                      Status
                    </th>
                    <th className="w-8 py-2.5 pl-2 font-medium">
                      <span className="sr-only">Open ledger</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {customers.map((customer) => {
                    const isRowSelected = selectedCustomerId === customer.id

                    return (
                      <tr
                        key={customer.id}
                        onClick={() => onSelectCustomer(customer)}
                        className={`group cursor-pointer transition-colors ${
                          isRowSelected
                            ? 'bg-navy-50/75'
                            : 'hover:bg-canvas/90 focus-within:bg-canvas/90'
                        }`}
                      >
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT_MAP[customer.status]}`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  onSelectCustomer(customer)
                                }}
                                aria-label={`View details and ledger for ${customer.name}`}
                                className="cursor-pointer rounded text-left font-semibold text-ink-primary transition-colors group-hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:ring-offset-2"
                              >
                                {customer.name}
                              </button>
                              <p className="text-xs text-ink-muted">
                                {customer.businessType} · {customer.city}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-xs font-medium text-ink-secondary tabular-nums">
                          {customer.phone}
                        </td>

                        <td
                          className={`px-4 py-3.5 text-right font-display font-bold tabular-nums ${
                            customer.outstandingAmount > 0
                              ? 'text-navy-900'
                              : 'text-ink-muted'
                          }`}
                        >
                          {formatINR(customer.outstandingAmount)}
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-xs font-medium text-ink-primary tabular-nums">
                            {customer.lastTransactionDate}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {customer.lastTransactionSummary}
                          </p>
                        </td>

                        <td className="py-3.5 pl-4 text-right">
                          <div className="inline-flex flex-col items-end gap-1">
                            <Badge variant={STATUS_BADGE_MAP[customer.status]}>
                              {customer.status}
                            </Badge>
                            <span className="text-[11px] text-ink-muted">
                              {customer.dueInfo}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 pl-2 text-right">
                          <ChevronRight
                            className="ml-auto h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-navy-900"
                            aria-hidden="true"
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="space-y-3 md:hidden">
              {customers.map((customer) => {
                const isRowSelected = selectedCustomerId === customer.id

                return (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => onSelectCustomer(customer)}
                    aria-label={`View details and ledger for ${customer.name}`}
                    className={`group w-full cursor-pointer rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 ${
                      isRowSelected
                        ? 'border-navy-700/40 bg-navy-50/70'
                        : 'border-border bg-canvas/50 hover:border-border-strong hover:bg-surface-muted/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT_MAP[customer.status]}`}
                            aria-hidden="true"
                          />
                          <p className="truncate text-sm font-semibold text-ink-primary group-hover:text-navy-900">
                            {customer.name}
                          </p>
                        </div>
                        <p className="mt-0.5 pl-4 text-xs text-ink-muted">
                          {customer.businessType} · {customer.city}
                        </p>
                      </div>

                      <Badge
                        variant={STATUS_BADGE_MAP[customer.status]}
                        className="shrink-0"
                      >
                        {customer.status}
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                      <div className="inline-flex items-center gap-1.5 text-xs text-ink-secondary tabular-nums">
                        <Phone
                          className="h-3.5 w-3.5 text-ink-muted"
                          aria-hidden="true"
                        />
                        <span>{customer.phone}</span>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] text-ink-muted">
                          Outstanding
                        </p>
                        <p
                          className={`font-display text-sm font-bold tabular-nums ${
                            customer.outstandingAmount > 0
                              ? 'text-navy-900'
                              : 'text-ink-muted'
                          }`}
                        >
                          {formatINR(customer.outstandingAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                      <span>Last: {customer.lastTransactionSummary}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-navy-900">
                        <span>{customer.dueInfo} · View ledger</span>
                        <ChevronRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
