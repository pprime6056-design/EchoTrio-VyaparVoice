import { Loader2, Mic, Sparkles, Square } from 'lucide-react'
import type { DemoVoicePreset, VoiceCounterStatus } from '../../types'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'
import type { BadgeVariant } from '../ui'

export interface VoiceRecordingCardProps {
  status: VoiceCounterStatus
  elapsedSeconds: number
  presets: readonly DemoVoicePreset[]
  activePresetId: string | null
  onStartRecording: () => void
  onStopRecording: () => void
  onSelectPreset: (preset: DemoVoicePreset) => void
}

const STATUS_CONFIG: Record<
  VoiceCounterStatus,
  { label: string; variant: BadgeVariant; helper: string }
> = {
  idle: {
    label: 'Idle',
    variant: 'neutral',
    helper: 'Tap the microphone or load a sample voice command below.',
  },
  listening: {
    label: 'Listening (Simulated)',
    variant: 'emerald',
    helper: 'Simulated voice capture in progress. Tap Stop when ready.',
  },
  processing: {
    label: 'Processing...',
    variant: 'navy',
    helper: 'Parsing transcript into structured ledger fields...',
  },
  completed: {
    label: 'Completed',
    variant: 'emerald',
    helper: 'Transaction draft populated. Review and confirm on the right.',
  },
}

const WAVEFORM_BARS = [
  { heightClass: 'h-4', delayMs: 0 },
  { heightClass: 'h-7', delayMs: 110 },
  { heightClass: 'h-10', delayMs: 220 },
  { heightClass: 'h-6', delayMs: 80 },
  { heightClass: 'h-11', delayMs: 180 },
  { heightClass: 'h-8', delayMs: 290 },
  { heightClass: 'h-12', delayMs: 140 },
  { heightClass: 'h-7', delayMs: 260 },
  { heightClass: 'h-10', delayMs: 60 },
  { heightClass: 'h-6', delayMs: 200 },
  { heightClass: 'h-9', delayMs: 320 },
  { heightClass: 'h-5', delayMs: 150 },
] as const

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function VoiceRecordingCard({
  status,
  elapsedSeconds,
  presets,
  activePresetId,
  onStartRecording,
  onStopRecording,
  onSelectPreset,
}: VoiceRecordingCardProps) {
  const statusMeta = STATUS_CONFIG[status]
  const isListening = status === 'listening'
  const isProcessing = status === 'processing'

  const handleMicClick = () => {
    if (isProcessing) return
    if (isListening) {
      onStopRecording()
    } else {
      onStartRecording()
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>Voice Capture</CardTitle>
          <CardDescription>
            Simulated counter capture (no real microphone required)
          </CardDescription>
        </div>
        <Badge variant={statusMeta.variant} className="shrink-0">
          {statusMeta.label}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Circular Mic Button + Timer + Simulated Waveform */}
        <div className="flex flex-col items-center rounded-xl border border-border/80 bg-canvas/70 px-4 py-6 text-center">
          <div className="relative flex items-center justify-center">
            {isListening ? (
              <span
                className="absolute h-28 w-28 animate-ping rounded-full bg-emerald-500/20"
                aria-hidden="true"
              />
            ) : null}

            <button
              type="button"
              onClick={handleMicClick}
              disabled={isProcessing}
              aria-label={
                isListening
                  ? 'Stop simulated voice recording'
                  : 'Start simulated voice recording'
              }
              className={`relative z-10 flex h-24 w-24 cursor-pointer items-center justify-center rounded-full text-white shadow-elevated transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/35 disabled:cursor-not-allowed disabled:opacity-65 ${
                isListening
                  ? 'bg-emerald-500 ring-4 ring-emerald-500/25 hover:bg-emerald-600'
                  : 'bg-emerald-600 hover:scale-[1.03] hover:bg-emerald-700'
              }`}
            >
              {isProcessing ? (
                <Loader2 className="h-9 w-9 animate-spin" aria-hidden="true" />
              ) : isListening ? (
                <Square className="h-8 w-8 fill-current" aria-hidden="true" />
              ) : (
                <Mic className="h-9 w-9" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="mt-4 space-y-1">
            <p
              className="font-mono text-xl font-semibold tracking-tight text-navy-900 tabular-nums"
              aria-live="off"
            >
              {formatDuration(elapsedSeconds)}
            </p>
            <p className="max-w-xs text-xs text-ink-secondary">
              {statusMeta.helper}
            </p>
          </div>

          {/* Visual Simulated Waveform */}
          <div
            aria-hidden="true"
            className="mt-5 flex h-12 items-center justify-center gap-1.5"
          >
            {WAVEFORM_BARS.map((bar, index) => (
              <span
                key={index}
                style={
                  isListening
                    ? { animationDelay: `${bar.delayMs}ms` }
                    : undefined
                }
                className={`w-1.5 rounded-full transition-all duration-200 ${
                  isListening
                    ? `${bar.heightClass} animate-vv-wave bg-emerald-500`
                    : 'h-2 bg-border-strong'
                }`}
              />
            ))}
          </div>

          {/* Explicit Start / Stop Controls */}
          <div className="mt-5 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              variant="accent"
              size="md"
              onClick={onStartRecording}
              disabled={isListening || isProcessing}
              className="w-full sm:w-auto"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>Start Recording</span>
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={onStopRecording}
              disabled={!isListening || isProcessing}
              className="w-full sm:w-auto"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop Recording</span>
            </Button>
          </div>
        </div>

        {/* Sample Demo Voice Commands */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Demo Voice Samples (load without microphone)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const isSelected = activePresetId === preset.id

              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isListening || isProcessing}
                  onClick={() => onSelectPreset(preset)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSelected
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-border bg-surface text-ink-secondary hover:border-navy-600/30 hover:bg-surface-muted hover:text-ink-primary'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
