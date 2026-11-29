import { AlertCircle, FileText, Loader2, MapPin, Pencil, Phone, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { formatINR } from '../../services'
import type {
  CustomerLedgerEntry,
  CustomerLedgerTransactionType,
  CustomerRecord,
  CustomerStatus,
} from '../../types'
import { Badge, Button } from '../ui'
import type { BadgeVariant } from '../ui'

export interface CustomerDetailDrawerProps {
  customer: CustomerRecord | null
  ledgerEntries: readonly CustomerLedgerEntry[]
  isLoadingLedger?: boolean
  ledgerError?: string | null
  onRetryLedger?: () => void
  isChildDialogOpen?: boolean
  onEditProfile?: (customer: CustomerRecord) => void
  onClose: () => void
}

const STATUS_BADGE_MAP: Record<CustomerStatus, BadgeVariant> = {
  Overdue: 'rose',
  Pending: 'amber',
  Settled: 'emerald',
}

const ENTRY_TYPE_BADGE_MAP: Record<CustomerLedgerTransactionType, BadgeVariant> =
  {
    'Opening Balance': 'neutral',
    'Credit Sale': 'amber',
    'Cash Sale': 'navy',
    'UPI Sale': 'navy',
    'Payment Received': 'emerald',
    'Credit Note': 'emerald',
  }

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function CustomerDetailDrawer({
  customer,
  ledgerEntries,
  isLoadingLedger = false,
  ledgerError = null,
  onRetryLedger,
  isChildDialogOpen = false,
  onEditProfile,
  onClose,
}: CustomerDetailDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previousFocusedRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const isChildDialogOpenRef = useRef(isChildDialogOpen)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    isChildDialogOpenRef.current = isChildDialogOpen
  }, [isChildDialogOpen])

  const customerId = customer?.id ?? null

  useEffect(() => {
    if (!customerId) {
      return undefined
    }

    previousFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimerId = window.setTimeout(() => {
      closeButtonRef.current?.focus()
    }, 0)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isChildDialogOpenRef.current) {
        return
      }

      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }

      if (event.key !== 'Tab' || !drawerRef.current) {
        return
      }

      const focusables = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )

      if (focusables.length === 0) {
        event.preventDefault()
        return
      }

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === first || active === drawerRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.clearTimeout(focusTimerId)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocusedRef.current?.isConnected) {
        previousFocusedRef.current.focus()
      }
    }
  }, [customerId])

  if (!customer) {
    return null
  }

  const totalDebit = ledgerEntries.reduce((sum, entry) => sum + entry.debit, 0)
  const totalCredit = ledgerEntries.reduce(
    (sum, entry) => sum + entry.credit,
    0,
  )

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-navy-950/45 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-drawer-title"
        aria-describedby="customer-drawer-subtitle"
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-surface shadow-elevated focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="customer-drawer-title"
                className="font-display text-lg font-bold tracking-tight text-ink-primary sm:text-xl"
              >
                {customer.name}
              </h2>
              <Badge variant="neutral" className="font-mono text-[11px]">
                {customer.id}
              </Badge>
              <Badge variant="amber">Demo Ledger</Badge>
            </div>
            <p
              id="customer-drawer-subtitle"
              className="text-xs text-ink-secondary"
            >
              {customer.businessType} · Read-only account statement
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close customer details"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto bg-canvas/60 px-5 py-5 sm:px-6">
          {/* Customer Contact & Balance Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs font-medium tracking-wide text-ink-secondary uppercase">
                Outstanding Balance
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p
                  className={`font-display text-2xl font-bold tracking-tight tabular-nums ${
                    customer.outstandingAmount > 0
                      ? 'text-navy-900'
                      : 'text-emerald-700'
                  }`}
                >
                  {formatINR(customer.outstandingAmount)}
                </p>
                <Badge variant={STATUS_BADGE_MAP[customer.status]}>
                  {customer.status}
                </Badge>
              </div>
              <p className="mt-2 border-t border-border/70 pt-2 text-xs text-ink-muted">
                {customer.dueInfo}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium tracking-wide text-ink-secondary uppercase">
                  Contact Information
                </p>
                {onEditProfile ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onEditProfile(customer)}
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit Profile</span>
                  </Button>
                ) : null}
              </div>
              <div className="mt-2 space-y-1.5 text-sm">
                <p className="flex items-center gap-2 font-medium text-ink-primary tabular-nums">
                  <Phone
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <span>{customer.phone}</span>
                </p>
                <p className="flex items-center gap-2 text-xs text-ink-secondary">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <span>{customer.city}</span>
                </p>
              </div>
              <p className="mt-2 border-t border-border/70 pt-2 text-xs text-ink-muted">
                Last activity: {customer.lastTransactionDate} (
                {customer.lastTransactionSummary})
              </p>
            </div>
          </div>

          {/* Read-Only Account Ledger */}
          <div className="rounded-xl border border-border bg-surface shadow-card">
            <div className="flex flex-col gap-2 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h3 className="text-sm font-semibold text-ink-primary">
                  Party Ledger (Read-Only)
                </h3>
                <p className="text-xs text-ink-muted">
                  Illustrative transaction history reconciling to{' '}
                  {formatINR(customer.outstandingAmount)}
                </p>
              </div>
              {isLoadingLedger ? (
                <Badge variant="neutral" className="self-start sm:self-auto">
                  Loading...
                </Badge>
              ) : ledgerError ? (
                <Badge variant="rose" className="self-start sm:self-auto">
                  Load failed
                </Badge>
              ) : (
                <Badge variant="navy" className="self-start sm:self-auto">
                  {ledgerEntries.length}{' '}
                  {ledgerEntries.length === 1 ? 'entry' : 'entries'}
                </Badge>
              )}
            </div>

            {isLoadingLedger ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center px-6 py-10 text-center"
              >
                <Loader2
                  className="h-6 w-6 animate-spin text-navy-700"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-ink-primary">
                  Loading account ledger...
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Fetching illustrative entries for {customer.name}.
                </p>
              </div>
            ) : ledgerError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center px-6 py-10 text-center"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                  <AlertCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Unable to load ledger
                </p>
                <p className="mt-1 max-w-xs text-xs text-ink-muted">
                  {ledgerError}
                </p>
                {onRetryLedger ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRetryLedger}
                    className="mt-4"
                  >
                    Retry
                  </Button>
                ) : null}
              </div>
            ) : ledgerEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-50 text-navy-900">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  No ledger entries available
                </p>
                <p className="mt-1 max-w-xs text-xs text-ink-muted">
                  There are no illustrative ledger entries recorded for{' '}
                  {customer.name} yet.
                </p>
              </div>
            ) : (
              <>
                {/* Ledger Totals Strip */}
                <div className="grid grid-cols-3 gap-2 border-b border-border/80 bg-canvas/60 px-4 py-3 text-xs sm:px-5">
                  <div>
                    <p className="text-[11px] font-medium text-ink-muted uppercase">
                      Total Debit
                    </p>
                    <p className="mt-0.5 font-semibold text-ink-primary tabular-nums">
                      {formatINR(totalDebit)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-ink-muted uppercase">
                      Total Credit
                    </p>
                    <p className="mt-0.5 font-semibold text-emerald-700 tabular-nums">
                      {formatINR(totalCredit)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-ink-muted uppercase">
                      Closing Due
                    </p>
                    <p className="mt-0.5 font-bold text-navy-900 tabular-nums">
                      {formatINR(customer.outstandingAmount)}
                    </p>
                  </div>
                </div>

                {/* Desktop & Tablet Ledger Table */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] font-semibold text-ink-muted uppercase">
                        <th className="py-2.5 pr-3 pl-5 font-medium">Date</th>
                        <th className="px-3 py-2.5 font-medium">
                          Description &amp; Type
                        </th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Debit
                        </th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Credit
                        </th>
                        <th className="py-2.5 pr-5 pl-3 text-right font-medium">
                          Balance
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {ledgerEntries.map((entry) => (
                        <tr
                          key={entry.id}
                          className="transition-colors hover:bg-canvas/70"
                        >
                          <td className="py-3 pr-3 pl-5 whitespace-nowrap text-ink-secondary tabular-nums">
                            {entry.date}
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-medium text-ink-primary">
                              {entry.description}
                            </p>
                            <Badge
                              variant={
                                ENTRY_TYPE_BADGE_MAP[entry.transactionType]
                              }
                              className="mt-1 px-2 py-0 text-[10px]"
                            >
                              {entry.transactionType}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 text-right font-medium whitespace-nowrap text-ink-primary tabular-nums">
                            {entry.debit > 0 ? formatINR(entry.debit) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right font-medium whitespace-nowrap text-emerald-700 tabular-nums">
                            {entry.credit > 0 ? formatINR(entry.credit) : '—'}
                          </td>
                          <td className="py-3 pr-5 pl-3 text-right font-semibold whitespace-nowrap text-navy-900 tabular-nums">
                            {formatINR(entry.balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Ledger Entries */}
                <div className="divide-y divide-border/70 sm:hidden">
                  {ledgerEntries.map((entry) => (
                    <div key={entry.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-ink-primary">
                            {entry.description}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            {entry.date}
                          </p>
                        </div>
                        <Badge
                          variant={ENTRY_TYPE_BADGE_MAP[entry.transactionType]}
                          className="shrink-0 text-[10px]"
                        >
                          {entry.transactionType}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-ink-muted">
                          {entry.debit > 0
                            ? `Debit: ${formatINR(entry.debit)}`
                            : `Credit: ${formatINR(entry.credit)}`}
                        </span>
                        <span className="font-semibold text-navy-900 tabular-nums">
                          Bal: {formatINR(entry.balance)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-5 py-3.5 sm:px-6">
          <p className="text-[11px] text-ink-muted">
            Demo state only — profile edits reset on reload; balances &amp;
            ledger are read-only.
          </p>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}
