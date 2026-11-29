import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  description: string
  badge?: ReactNode
  actions?: ReactNode
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            {title}
          </h1>
          {badge}
        </div>
        <p className="text-sm text-ink-secondary">{description}</p>
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2.5">{actions}</div>
      ) : null}
    </div>
  )
}
