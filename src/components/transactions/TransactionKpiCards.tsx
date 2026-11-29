import { ArrowLeftRight, IndianRupee, Receipt, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { computeTransactionSummary, formatINR } from '../../services'
import type { TransactionDatePeriod, TransactionRecord } from '../../types'
import { Badge, Card } from '../ui'
import type { BadgeVariant } from '../ui'

export interface TransactionKpiCardsProps {
  records: readonly TransactionRecord[]
  period: TransactionDatePeriod
}

interface KpiCardItem {
  id: string
  label: string
  value: string
  badgeText: string
  badgeVariant: BadgeVariant
  helperText: string
  icon: LucideIcon
  iconBg: string
  iconColor: string
  accentBar: string
}

const PERIOD_LABEL_MAP: Record<TransactionDatePeriod, string> = {
  all: 'All demo dates',
  today: 'Today (29 Nov)',
  yesterday: 'Yesterday (28 Nov)',
  last_7_days: 'Last 7 days',
}

export function TransactionKpiCards({
  records,
  period,
}: TransactionKpiCardsProps) {
  const totals = computeTransactionSummary(records)
  const grossSales = totals.salesTotal + totals.creditSalesTotal
  const periodLabel = PERIOD_LABEL_MAP[period]

  const kpiItems: readonly KpiCardItem[] = [
    {
      id: 'total-entries',
      label: 'Total Entries',
      value: String(totals.totalCount),
      badgeText: periodLabel,
      badgeVariant: 'navy',
      helperText: 'Illustrative daybook records',
      icon: ArrowLeftRight,
      iconBg: 'bg-navy-50',
      iconColor: 'text-navy-900',
      accentBar: 'bg-navy-900',
    },
    {
      id: 'gross-sales',
      label: 'Sales & Credit Sales',
      value: formatINR(grossSales),
      badgeText: `Credit ${formatINR(totals.creditSalesTotal)}`,
      badgeVariant: 'amber',
      helperText: `Cash/UPI sales ${formatINR(totals.salesTotal)}`,
      icon: IndianRupee,
      iconBg: 'bg-navy-50',
      iconColor: 'text-navy-900',
      accentBar: 'bg-navy-700',
    },
    {
      id: 'payments-collected',
      label: 'Payments Collected',
      value: formatINR(totals.paymentsTotal),
      badgeText: 'Inflows',
      badgeVariant: 'emerald',
      helperText: 'Customer dues settled',
      icon: Wallet,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-700',
      accentBar: 'bg-emerald-600',
    },
    {
      id: 'shop-expenses',
      label: 'Shop Expenses',
      value: formatINR(totals.expensesTotal),
      badgeText: 'Outflows',
      badgeVariant: 'neutral',
      helperText: 'Freight, supplies & utilities',
      icon: Receipt,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-700',
      accentBar: 'bg-amber-500',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpiItems.map((item) => {
        const Icon = item.icon

        return (
          <Card
            key={item.id}
            className="group relative overflow-hidden p-5 transition-all duration-200 hover:border-border-strong hover:shadow-elevated"
          >
            <div
              className={`absolute inset-x-0 top-0 h-0.5 ${item.accentBar} opacity-80`}
              aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium tracking-wide text-ink-secondary uppercase">
                  {item.label}
                </p>
                <p className="font-display text-2xl font-bold tracking-tight text-ink-primary tabular-nums">
                  {item.value}
                </p>
              </div>

              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.iconBg} ${item.iconColor} transition-transform duration-200 group-hover:scale-105`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
              <Badge variant={item.badgeVariant} className="tabular-nums">
                {item.badgeText}
              </Badge>
              <span className="text-xs text-ink-muted">{item.helperText}</span>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
