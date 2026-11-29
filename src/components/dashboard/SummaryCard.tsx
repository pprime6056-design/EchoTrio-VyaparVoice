import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  IndianRupee,
  Receipt,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatINR } from '../../services'
import type { SummaryMetric, SummaryMetricId } from '../../types'
import { Card } from '../ui'

export interface SummaryCardProps {
  metric: SummaryMetric
}

const METRIC_ICON_MAP: Record<
  SummaryMetricId,
  { icon: LucideIcon; iconBg: string; iconColor: string; accentBar: string }
> = {
  sales: {
    icon: IndianRupee,
    iconBg: 'bg-navy-50',
    iconColor: 'text-navy-900',
    accentBar: 'bg-navy-900',
  },
  expenses: {
    icon: Receipt,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-700',
    accentBar: 'bg-amber-500',
  },
  collections: {
    icon: Wallet,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-700',
    accentBar: 'bg-emerald-600',
  },
  outstanding: {
    icon: Clock,
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-700',
    accentBar: 'bg-rose-500',
  },
}

export function SummaryCard({ metric }: SummaryCardProps) {
  const visual = METRIC_ICON_MAP[metric.id]
  const Icon = visual.icon

  const isFavorableTrend =
    (metric.trend === 'up' && metric.isPositiveGood) ||
    (metric.trend === 'down' && !metric.isPositiveGood)

  const TrendIcon = metric.trend === 'down' ? ArrowDownRight : ArrowUpRight
  const formattedDelta = `${metric.changePercent > 0 ? '+' : ''}${metric.changePercent.toFixed(1)}%`

  return (
    <Card className="group relative overflow-hidden p-5 transition-all duration-200 hover:border-border-strong hover:shadow-elevated">
      <div
        className={`absolute inset-x-0 top-0 h-0.5 ${visual.accentBar} opacity-80`}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-ink-secondary uppercase">
            {metric.label}
          </p>
          <p className="font-display text-2xl font-bold tracking-tight text-ink-primary tabular-nums">
            {formatINR(metric.amount)}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${visual.iconBg} ${visual.iconColor} transition-transform duration-200 group-hover:scale-105`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
            isFavorableTrend
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <TrendIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {formattedDelta}
        </span>
        <span className="text-xs text-ink-muted">{metric.comparisonLabel}</span>
      </div>

      <p className="mt-1.5 text-xs text-ink-secondary">{metric.helperText}</p>
    </Card>
  )
}
