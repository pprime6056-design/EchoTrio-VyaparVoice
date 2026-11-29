import { Check, Languages } from 'lucide-react'
import { useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { DEMO_SAMPLE_CUSTOMER, VOICE_LANGUAGE_OPTIONS } from '../../data/settings'
import {
  formatDemoPreviewPhone,
  formatINR,
  getLanguageOption,
} from '../../services'
import type { DemoSettingsState, VoiceLanguageId } from '../../types'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'
import { SettingsSwitch } from './SettingsSwitch'

export interface LanguagePreferencesCardProps {
  settings: DemoSettingsState
  onLanguageChange: (language: VoiceLanguageId) => void
  onToggleInrReadback: (checked: boolean) => void
}

export function LanguagePreferencesCard({
  settings,
  onLanguageChange,
  onToggleInrReadback,
}: LanguagePreferencesCardProps) {
  const radioRefs = useRef<Partial<Record<VoiceLanguageId, HTMLButtonElement | null>>>({})
  const activeLanguage = getLanguageOption(settings.language)
  const previewPhone = formatDemoPreviewPhone(
    DEMO_SAMPLE_CUSTOMER.phone,
    settings.maskPhoneInPreview,
  )

  const handleRadioKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    const isNext = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    const isPrev = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    if (!isNext && !isPrev) return

    event.preventDefault()
    const total = VOICE_LANGUAGE_OPTIONS.length
    const nextIndex = isNext
      ? (currentIndex + 1) % total
      : (currentIndex - 1 + total) % total
    const nextOption = VOICE_LANGUAGE_OPTIONS[nextIndex]

    onLanguageChange(nextOption.id)
    radioRefs.current[nextOption.id]?.focus()
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-900">
            <Languages className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Voice &amp; Language Preferences</CardTitle>
            <CardDescription>
              Choose a preferred shop language for this demo session (resets on
              page reload)
            </CardDescription>
          </div>
        </div>
        <Badge
          variant="emerald"
          className="shrink-0 self-start whitespace-nowrap sm:self-auto"
        >
          Active: {activeLanguage.label}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* 4 Language Options */}
        <div className="space-y-2">
          <span
            id="voice-language-group-label"
            className="block text-xs font-semibold tracking-wide text-ink-secondary uppercase"
          >
            Select Language
          </span>
          <div
            role="radiogroup"
            aria-labelledby="voice-language-group-label"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {VOICE_LANGUAGE_OPTIONS.map((option, index) => {
              const isSelected = settings.language === option.id

              return (
                <button
                  key={option.id}
                  ref={(node) => {
                    radioRefs.current[option.id] = node
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onLanguageChange(option.id)}
                  onKeyDown={(event) => handleRadioKeyDown(event, index)}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-500/30'
                      : 'border-border bg-surface hover:border-border-strong hover:bg-canvas/70'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink-primary">
                        {option.label}
                      </span>
                      <span className="text-xs font-medium text-ink-muted">
                        {option.nativeLabel}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {option.description}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-border-strong bg-surface'
                    }`}
                  >
                    {isSelected ? <Check className="h-3 w-3" /> : null}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* INR Readback Companion Control */}
        <SettingsSwitch
          id="settings-inr-readback"
          label="Show INR Amount Readback in Demo Preview"
          description={`Displays formatted INR totals (e.g. ${formatINR(DEMO_SAMPLE_CUSTOMER.amount)}) in the sample confirmation box below. Affects preview UI only.`}
          checked={settings.showInrReadback}
          onChange={onToggleInrReadback}
        />

        {/* Live Interactive Language & Privacy Demo Preview */}
        <div className="rounded-xl border border-border bg-canvas/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
            <span className="text-xs font-semibold text-navy-900">
              Interactive Demo Preview ({activeLanguage.label})
            </span>
            <Badge variant="amber" className="shrink-0 whitespace-nowrap">
              Simulated Preview Only
            </Badge>
          </div>

          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-ink-secondary">
              <span>
                Party:{' '}
                <strong className="font-semibold text-ink-primary">
                  {DEMO_SAMPLE_CUSTOMER.name}
                </strong>
              </span>
              <span className="font-mono text-ink-secondary tabular-nums">
                {previewPhone}
              </span>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3">
              <p className="text-[11px] font-medium text-ink-muted uppercase">
                Sample Phrase
              </p>
              {settings.hideTranscriptInPreview ? (
                <p className="mt-1 italic text-ink-muted">
                  Sample transcript hidden by demo privacy preference.
                </p>
              ) : (
                <p className="mt-1 text-sm leading-relaxed text-ink-primary">
                  &ldquo;{activeLanguage.sampleTranscript}&rdquo;
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3 py-2">
              <span className="font-medium text-emerald-900">
                {activeLanguage.sampleReadback}
              </span>
              {settings.showInrReadback ? (
                <span className="font-display text-sm font-bold text-emerald-700 tabular-nums">
                  {formatINR(DEMO_SAMPLE_CUSTOMER.amount)}
                </span>
              ) : (
                <span className="text-[11px] text-ink-muted">
                  Amount readback off
                </span>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
