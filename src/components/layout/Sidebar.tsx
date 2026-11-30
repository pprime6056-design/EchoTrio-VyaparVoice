
import { AudioWaveform, LogOut, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { PRIMARY_NAV_ITEMS } from '../../data/navigation'

export type SidebarSessionMode = 'demo' | 'supabase' | null

export interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  sessionDisplayName?: string
  sessionMode?: SidebarSessionMode
  onExitDemo: () => void
  isExiting?: boolean
}

export function Sidebar({
  isOpen,
  onClose,
  sessionDisplayName = 'Shop Owner',
  sessionMode = null,
  onExitDemo,
  isExiting = false,
}: SidebarProps) {
  const isSupabaseSession = sessionMode === 'supabase'
  const isDemoSession = sessionMode === 'demo'

  const sessionLabel = isSupabaseSession
    ? 'Supabase-connected shop session'
    : isDemoSession
      ? 'Temporary in-memory demo session'
      : 'Checking session status...'

  const actionLabel = isSupabaseSession
    ? 'Sign Out'
    : isDemoSession
      ? 'Exit Demo'
      : 'End Session'

  const statusColor = isSupabaseSession
    ? 'bg-emerald-500'
    : isDemoSession
      ? 'bg-amber-400'
      : 'bg-slate-400'

  return (
    <>
      {/* Mobile drawer backdrop */}
      {isOpen ? (
        <div
          className="fixed inset-0 z-30 bg-navy-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-sidebar flex-col bg-navy-900 text-white transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-topbar items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-navy-950 shadow-xs">
              <AudioWaveform className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="leading-tight">
              <span className="block font-display text-base font-bold tracking-tight text-white">
                VyaparVoice
              </span>
              <span className="block text-[11px] font-medium text-white/60">
                Voice Accounting
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
            Workspace
          </p>

          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-navy-800 text-white ring-1 ring-white/10'
                      : 'text-white/75 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-emerald-500'
                            : 'text-white/60 group-hover:text-white/90'
                        }`}
                        aria-hidden="true"
                      />

                      <span>{item.label}</span>
                    </span>

                    {item.badge ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                        {item.badge}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Footer Session Status */}
        <div className="border-t border-white/10 p-4">
          <div className="space-y-2.5 rounded-lg bg-navy-800/80 px-3 py-2.5">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${statusColor}`}
                />

                <span className="truncate text-xs font-medium text-white/95">
                  {sessionDisplayName}
                </span>
              </div>

              <p
                className="mt-1 text-[11px] text-white/55"
                aria-live="polite"
              >
                {sessionLabel}
              </p>
            </div>

            <button
              type="button"
              disabled={isExiting || !sessionMode}
              onClick={() => {
                onClose()
                onExitDemo()
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:pointer-events-none disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />

              <span>{isExiting ? 'Signing Out...' : actionLabel}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
