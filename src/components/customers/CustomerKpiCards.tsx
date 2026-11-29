import { AlertCircle, IndianRupee, Users, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatINR } from '../../services'
import type { CustomerRecord } from '../../types'
import { Badge, Card } from '../ui'
import type { BadgeVariant } from '../ui'

export interface CustomerKpiCardsProps {
  customers: readonly CustomerRecord[]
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

export function CustomerKpiCards({ customers }: CustomerKpiCardsProps) {
  const totalCustomers = customers.length
  const overdueCustomers = customers.filter(
    (customer) => customer.status === 'Overdue',
  )
  const pendingCustomers = customers.filter(
    (customer) => customer.status === 'Pending',
  )
  const settledCustomers = customers.filter(
    (customer) => customer.status === 'Settled',
  )

  const totalReceivables = customers.reduce(
    (sum, customer) => sum + customer.outstandingAmount,
    0,
  )
  const overdueReceivables = overdueCustomers.reduce(
    (sum, customer) => sum + customer.outstandingAmount,
    0,
  )
  const collectedThisWeek = customers.reduce(
    (sum, customer) => sum + customer.collectedThisWeek,
    0,
  )
  const activeCreditCount = overdueCustomers.length + pendingCustomers.length

  const kpiItems: readonly KpiCardItem[] = [
    {
      id: 'total-customers',
      label: 'Total Customers',
      value: String(totalCustomers),
      badgeText: `${settledCustomers.length} settled`,
      badgeVariant: 'navy',
      helperText: `${activeCreditCount} with active balances`,
      icon: Users,
      iconBg: 'bg-navy-50',
      iconColor: 'text-navy-900',
      accentBar: 'bg-navy-900',
    },
    {
      id: 'total-receivables',
      label: 'Total Receivables',
      value: formatINR(totalReceivables),
      badgeText: `${activeCreditCount} accounts`,
      badgeVariant: 'amber',
      helperText: 'Illustrative total udhar due',
      icon: IndianRupee,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-700',
      accentBar: 'bg-amber-500',
    },
    {
      id: 'overdue-accounts',
      label: 'Overdue Accounts',
      value: String(overdueCustomers.length),
      badgeText: formatINR(overdueReceivables),
      badgeVariant: overdueCustomers.length > 0 ? 'rose' : 'emerald',
      helperText: 'Past scheduled due date',
      icon: AlertCircle,
      iconBg: 'bg-rose-50',
      iconColor: 'text-rose-700',
      accentBar: 'bg-rose-500',
    },
    {
      id: 'collected-week',
      label: 'Collected This Week',
      value: formatINR(collectedThisWeek),
      badgeText: '7-day receipts',
      badgeVariant: 'emerald',
      helperText: 'Cash, UPI & bank settlements',
      icon: Wallet,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-700',
      accentBar: 'bg-emerald-600',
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
