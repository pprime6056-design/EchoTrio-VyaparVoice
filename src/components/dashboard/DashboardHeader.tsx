import { Calendar, Mic } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DASHBOARD_PERIOD_OPTIONS } from '../../data/dashboard'
import { formatDisplayDate } from '../../services'
import type { DashboardPeriod } from '../../types'
import { Button } from '../ui'

export interface DashboardHeaderProps {
  period: DashboardPeriod
  onPeriodChange: (period: DashboardPeriod) => void
  currentDate?: Date
}

export function DashboardHeader({
  period,
  onPeriodChange,
  currentDate = new Date(),
}: DashboardHeaderProps) {
  const navigate = useNavigate()
  const formattedDate = formatDisplayDate(currentDate)

  return (
    <div className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
          <Calendar className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span>{formattedDate}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-[26px]">
          Good morning, Anand
        </h1>
        <p className="text-sm text-ink-secondary">
          Here&apos;s what&apos;s happening with your business today.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div
          role="group"
          aria-label="Filter summary period"
          className="flex w-full items-center rounded-lg border border-border bg-surface p-1 shadow-xs sm:inline-flex sm:w-auto"
        >
          {DASHBOARD_PERIOD_OPTIONS.map((option) => {
            const isSelected = period === option.value

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onPeriodChange(option.value)}
                aria-pressed={isSelected}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors sm:flex-none ${
                  isSelected
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>

        <Button
          variant="accent"
          size="md"
          className="w-full sm:w-auto"
          onClick={() => navigate('/voice-counter')}
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>Start Counter</span>
        </Button>
      </div>
    </div>
  )
}
