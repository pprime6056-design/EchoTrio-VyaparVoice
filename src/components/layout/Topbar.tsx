import { LogOut, Menu, Mic } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface TopbarProps {
  sectionTitle: string
  onOpenMenu: () => void
  onExitDemo: () => void
  isExiting?: boolean
}

export function Topbar({
  sectionTitle,
  onOpenMenu,
  onExitDemo,
  isExiting = false,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-topbar items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink-primary lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden font-medium text-ink-muted sm:inline">
            VyaparVoice
          </span>
          <span className="hidden text-border-strong sm:inline">/</span>
          <span className="truncate font-semibold text-ink-primary">
            {sectionTitle}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Link
          to="/voice-counter"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 sm:px-3.5"
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voice Counter</span>
        </Link>

        <button
          type="button"
          onClick={onExitDemo}
          disabled={isExiting}
          aria-label="Exit demo session"
          title="Exit demo session"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 sm:px-3"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Exit Demo</span>
        </button>
      </div>
    </header>
  )
}
