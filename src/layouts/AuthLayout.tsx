import { AudioWaveform } from 'lucide-react'
import type { ReactNode } from 'react'

export interface AuthLayoutProps {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 text-ink-primary sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        {/* Brand Mark */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 shadow-card">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500 text-navy-950">
              <AudioWaveform className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="leading-tight">
            <span className="block font-display text-xl font-bold tracking-tight text-navy-900">
              VyaparVoice
            </span>
            <span className="block text-xs font-medium text-ink-muted">
              Voice-First Shop Accounting
            </span>
          </div>
        </div>

        {children}
      </div>

      <footer className="mt-8 text-center text-xs text-ink-muted">
        VyaparVoice Demo Shell · Illustrative frontend preview only
      </footer>
    </div>
  )
}
