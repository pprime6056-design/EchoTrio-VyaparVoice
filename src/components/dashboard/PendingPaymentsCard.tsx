import { ArrowRight, Bell, Check, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatINR } from '../../services'
import type { DueStatus, PendingPaymentItem } from '../../types'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'
import type { BadgeVariant } from '../ui'

export interface PendingPaymentsCardProps {
  payments: readonly PendingPaymentItem[]
}

const DUE_BADGE_MAP: Record<DueStatus, BadgeVariant> = {
  overdue: 'rose',
  due_today: 'amber',
  upcoming: 'neutral',
}

const DUE_DOT_MAP: Record<DueStatus, string> = {
  overdue: 'bg-rose-500',
  due_today: 'bg-amber-500',
  upcoming: 'bg-slate-400',
}

export function PendingPaymentsCard({ payments }: PendingPaymentsCardProps) {
  const [remindedIds, setRemindedIds] = useState<string[]>([])
  const [lastReminded, setLastReminded] = useState<PendingPaymentItem | null>(
    null,
  )

  const totalPending = payments.reduce((sum, item) => sum + item.amount, 0)
  const overdueCount = payments.filter(
    (item) => item.dueStatus === 'overdue',
  ).length

  const handleToggleReminder = (item: PendingPaymentItem) => {
    const alreadyReminded = remindedIds.includes(item.id)

    if (alreadyReminded) {
      setRemindedIds((prev) => prev.filter((entry) => entry !== item.id))
      if (lastReminded?.id === item.id) {
        setLastReminded(null)
      }
      return
    }

    setRemindedIds((prev) => [...prev, item.id])
    setLastReminded(item)
  }

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>Pending Payments</CardTitle>
          <CardDescription>
            {overdueCount} overdue · Illustrative credit dues
          </CardDescription>
        </div>
        <Badge variant="navy" className="shrink-0 font-semibold tabular-nums">
          {formatINR(totalPending)}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        {lastReminded ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs text-emerald-800"
          >
            <p className="min-w-0 leading-relaxed">
              Demo reminder queued for{' '}
              <span className="font-semibold">{lastReminded.customerName}</span>{' '}
              ({formatINR(lastReminded.amount)}).
            </p>
            <button
              type="button"
              onClick={() => setLastReminded(null)}
              aria-label="Dismiss reminder notice"
              className="shrink-0 cursor-pointer rounded p-0.5 text-emerald-700 transition-colors hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <div className="divide-y divide-border/80">
          {payments.map((item) => {
            const isReminded = remindedIds.includes(item.id)

            return (
              <div
                key={item.id}
                className="flex flex-col gap-2.5 rounded-md py-3.5 transition-colors first:pt-0 last:pb-0 hover:bg-canvas/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${DUE_DOT_MAP[item.dueStatus]}`}
                        aria-hidden="true"
                      />
                      <p className="truncate text-sm font-semibold text-ink-primary">
                        {item.customerName}
                      </p>
                    </div>
                    <p className="mt-1 pl-4 text-xs text-ink-muted">
                      {item.invoiceCount}{' '}
                      {item.invoiceCount === 1 ? 'invoice' : 'invoices'} ·{' '}
                      {item.phoneLabel}
                    </p>
                  </div>

                  <p className="shrink-0 font-display text-base font-bold text-navy-900 tabular-nums">
                    {formatINR(item.amount)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pl-4">
                  <Badge variant={DUE_BADGE_MAP[item.dueStatus]}>
                    {item.dueText}
                  </Badge>

                  <button
                    type="button"
                    onClick={() => handleToggleReminder(item)}
                    aria-pressed={isReminded}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isReminded
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70'
                        : 'border-border bg-surface text-navy-900 hover:border-navy-600/30 hover:bg-navy-50'
                    }`}
                  >
                    {isReminded ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reminded</span>
                      </>
                    ) : (
                      <>
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remind</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        <div className="border-t border-border pt-3">
          <Link
            to="/customers"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas/70 px-3 py-2 text-xs font-semibold text-navy-900 transition-colors hover:border-border-strong hover:bg-surface-muted"
          >
            <span>Manage All Customer Ledgers</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
