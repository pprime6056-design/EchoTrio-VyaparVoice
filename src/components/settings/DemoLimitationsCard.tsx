import { AlertTriangle, RotateCcw, Store } from 'lucide-react'
import { DEMO_SAMPLE_CUSTOMER } from '../../data/settings'
import { formatINR, getLanguageOption } from '../../services'
import type { DemoSettingsState } from '../../types'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'

export interface DemoLimitationsCardProps {
  settings: DemoSettingsState
  isDefault: boolean
  isUpdating?: boolean
  onResetDefaults: () => void
}

export function DemoLimitationsCard({
  settings,
  isDefault,
  isUpdating = false,
  onResetDefaults,
}: DemoLimitationsCardProps) {
  const activeLanguage = getLanguageOption(settings.language)

  return (
    <Card className="flex flex-col overflow-hidden lg:sticky lg:top-22">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Store className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Demo Workspace &amp; Limitations</CardTitle>
            <CardDescription>
              Temporary session summary (resets on page reload)
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-5">
        <div className="space-y-4">
          <dl className="divide-y divide-border/70 rounded-xl border border-border bg-canvas/50 px-4 text-xs">
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-ink-muted">Illustrative Shop</dt>
              <dd className="text-right font-semibold text-ink-primary">
                Anand General &amp; Kirana Store
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-ink-muted">Currency Convention</dt>
              <dd className="font-semibold text-navy-900 tabular-nums">
                INR ({formatINR(128450)})
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-ink-muted">Selected Language</dt>
              <dd>
                <Badge variant="emerald">{activeLanguage.label}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-ink-muted">Sample INR Readback</dt>
              <dd className="font-medium text-ink-primary">
                {settings.showInrReadback
                  ? `On (${formatINR(DEMO_SAMPLE_CUSTOMER.amount)})`
                  : 'Off'}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <dt className="shrink-0 text-ink-muted">Storage Mode</dt>
              <dd>
                <Badge variant="amber" className="shrink-0 whitespace-nowrap">
                  Memory Only
                </Badge>
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>Current Demo Limitations</span>
            </div>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-amber-950/85">
              <li>
                All figures, party balances, and voice transcripts are
                illustrative mock data.
              </li>
              <li>
                No backend API, database persistence, or user authentication is
                connected.
              </li>
              <li>
                Any language or privacy changes made here are temporary and
                reset when the page reloads.
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isDefault || isUpdating}
            onClick={onResetDefaults}
            className="w-full"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>
              {isUpdating
                ? 'Updating...'
                : isDefault
                  ? 'Using Default Preferences'
                  : 'Reset to Defaults'}
            </span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
