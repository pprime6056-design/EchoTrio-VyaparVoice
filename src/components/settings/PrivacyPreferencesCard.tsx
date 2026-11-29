import { Info, Shield } from 'lucide-react'
import { DEMO_SAMPLE_CUSTOMER } from '../../data/settings'
import { formatDemoPreviewPhone } from '../../services'
import type { DemoSettingsState } from '../../types'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'
import { SettingsSwitch } from './SettingsSwitch'

export interface PrivacyPreferencesCardProps {
  settings: DemoSettingsState
  onToggleMaskPhone: (checked: boolean) => void
  onToggleHideTranscript: (checked: boolean) => void
}

export function PrivacyPreferencesCard({
  settings,
  onToggleMaskPhone,
  onToggleHideTranscript,
}: PrivacyPreferencesCardProps) {
  const previewPhone = formatDemoPreviewPhone(
    DEMO_SAMPLE_CUSTOMER.phone,
    settings.maskPhoneInPreview,
  )

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Privacy Preferences (Demo Controls)</CardTitle>
            <CardDescription>
              Local UI display preferences only — no backend storage or
              microphone permissions are modified
            </CardDescription>
          </div>
        </div>
        <Badge
          variant="neutral"
          className="shrink-0 self-start whitespace-nowrap sm:self-auto"
        >
          Client-Side Only
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-navy-100 bg-navy-50/70 px-3.5 py-2.5 text-xs text-navy-900">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-navy-700"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            This demo uses illustrative mock data and does not send audio,
            transcripts, or settings to a backend server. The toggles below
            control only the local demo preview in browser memory—they do not
            change real browser microphone permissions, data retention, or
            account security.
          </p>
        </div>

        <SettingsSwitch
          id="settings-mask-phone"
          label="Mask Phone Numbers in Demo Preview"
          description="Replaces middle digits in the Settings demo preview box (e.g. +91 98204 •••12) instead of showing the full sample number. Does not modify real records."
          checked={settings.maskPhoneInPreview}
          onChange={onToggleMaskPhone}
        />

        <SettingsSwitch
          id="settings-hide-transcript"
          label="Hide Sample Transcript Text in Demo Preview"
          description="Conceals the sample spoken phrase inside the Settings demo preview box. Does not disable browser microphone access or external services."
          checked={settings.hideTranscriptInPreview}
          onChange={onToggleHideTranscript}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas/60 px-3.5 py-2.5 text-xs">
          <span className="text-ink-secondary">
            Current preview output:{' '}
            <strong className="font-mono font-semibold text-ink-primary tabular-nums">
              {previewPhone}
            </strong>
          </span>
          <span className="text-ink-muted">
            Sample transcript:{' '}
            <strong className="font-semibold text-ink-primary">
              {settings.hideTranscriptInPreview ? 'Hidden' : 'Visible'}
            </strong>
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
