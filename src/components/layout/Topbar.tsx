import { Menu, Mic } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface TopbarProps {
  sectionTitle: string
  onOpenMenu: () => void
}

export function Topbar({ sectionTitle, onOpenMenu }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-topbar items-center justify-between border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink-primary lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm">
          <span className="hidden font-medium text-ink-muted sm:inline">
            VyaparVoice
          </span>
          <span className="hidden text-border-strong sm:inline">/</span>
          <span className="font-semibold text-ink-primary">{sectionTitle}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Link
          to="/voice-counter"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voice Counter</span>
        </Link>
      </div>
    </header>
  )
}
