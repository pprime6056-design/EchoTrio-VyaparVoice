import { BarChart3, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCompactINR, formatINR } from '../../services'
import type { DailyPerformancePoint } from '../../types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui'

export interface BusinessPerformanceChartProps {
  data: readonly DailyPerformancePoint[]
}

type ChartMode = 'bar' | 'area'

const SALES_COLOR = '#0f1e3d'
const EXPENSES_COLOR = '#f59e0b'

interface TooltipPayloadEntry {
  dataKey?: string | number
  name?: string
  value?: number
  color?: string
  payload?: DailyPerformancePoint
}

interface CustomTooltipProps {
  active?: boolean
  payload?: TooltipPayloadEntry[]
}

function PerformanceTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null
  }

  const point = payload[0]?.payload
  const salesValue = point?.sales ?? 0
  const expensesValue = point?.expenses ?? 0
  const netValue = salesValue - expensesValue

  return (
    <div className="min-w-48 rounded-lg border border-border-strong bg-surface p-3 shadow-elevated">
      <p className="mb-2 border-b border-border/70 pb-1.5 text-xs font-semibold text-ink-primary">
        {point ? `${point.day}, ${point.fullDate}` : ''}
      </p>
      <div className="space-y-1.5">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-2 font-medium text-ink-secondary">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-ink-primary tabular-nums">
              {formatINR(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
        <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-border/70 pt-1.5 text-xs">
          <span className="font-medium text-ink-muted">Net Cash Flow</span>
          <span className="font-bold text-emerald-700 tabular-nums">
            {formatINR(netValue)}
          </span>
        </div>
      </div>
    </div>
  )
}

export function BusinessPerformanceChart({
  data,
}: BusinessPerformanceChartProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('bar')

  const totalSales = data.reduce((sum, item) => sum + item.sales, 0)
  const totalExpenses = data.reduce((sum, item) => sum + item.expenses, 0)
  const netMargin = totalSales - totalExpenses

  const mutableData = data.map((point) => ({ ...point }))

  return (
    <Card className="h-full overflow-hidden">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle>Business Performance</CardTitle>
          <CardDescription>
            7-day sales and expenses overview (illustrative INR figures)
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: SALES_COLOR }}
              />
              Sales
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: EXPENSES_COLOR }}
              />
              Expenses
            </span>
          </div>

          <div
            role="group"
            aria-label="Chart visualization type"
            className="inline-flex items-center rounded-lg border border-border bg-canvas p-0.5"
          >
            <button
              type="button"
              onClick={() => setChartMode('bar')}
              aria-pressed={chartMode === 'bar'}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                chartMode === 'bar'
                  ? 'bg-surface text-navy-900 shadow-xs'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bars</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('area')}
              aria-pressed={chartMode === 'area'}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                chartMode === 'area'
                  ? 'bg-surface text-navy-900 shadow-xs'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trend</span>
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-border/80 bg-canvas/70 p-3 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-medium text-ink-muted uppercase">
              7-Day Sales
            </p>
            <p className="mt-0.5 font-display text-base font-bold text-navy-900 tabular-nums">
              {formatINR(totalSales)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-muted uppercase">
              7-Day Expenses
            </p>
            <p className="mt-0.5 font-display text-base font-bold text-amber-700 tabular-nums">
              {formatINR(totalExpenses)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-muted uppercase">
              Net Cash Flow
            </p>
            <p className="mt-0.5 font-display text-base font-bold text-emerald-700 tabular-nums">
              {formatINR(netMargin)}
            </p>
          </div>
        </div>

        <div className="h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {chartMode === 'bar' ? (
              <BarChart
                data={mutableData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                barGap={6}
                barCategoryGap="22%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="day"
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                  tickMargin={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickCount={5}
                  domain={[0, 'auto']}
                  tickFormatter={(value: number) => formatCompactINR(value)}
                  tick={{ fill: '#475569', fontSize: 12 }}
                  width={52}
                />
                <Tooltip
                  cursor={{ fill: '#f1f4f9', radius: 6 }}
                  content={<PerformanceTooltip />}
                />
                <Bar
                  dataKey="sales"
                  name="Sales"
                  fill={SALES_COLOR}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill={EXPENSES_COLOR}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            ) : (
              <AreaChart
                data={mutableData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={SALES_COLOR} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={SALES_COLOR} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expensesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={EXPENSES_COLOR}
                      stopOpacity={0.22}
                    />
                    <stop
                      offset="95%"
                      stopColor={EXPENSES_COLOR}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="day"
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                  tickMargin={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickCount={5}
                  domain={[0, 'auto']}
                  tickFormatter={(value: number) => formatCompactINR(value)}
                  tick={{ fill: '#475569', fontSize: 12 }}
                  width={52}
                />
                <Tooltip content={<PerformanceTooltip />} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Sales"
                  stroke={SALES_COLOR}
                  strokeWidth={2.5}
                  fill="url(#salesFill)"
                  activeDot={{ r: 5, fill: SALES_COLOR, stroke: '#ffffff', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke={EXPENSES_COLOR}
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  fill="url(#expensesFill)"
                  activeDot={{ r: 5, fill: EXPENSES_COLOR, stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
