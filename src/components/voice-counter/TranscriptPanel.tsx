import { AudioLines, Check, Pencil, RotateCcw, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { VoiceCounterStatus } from '../../types'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'

export interface TranscriptPanelProps {
  transcript: string
  status: VoiceCounterStatus
  onTranscriptChange: (nextTranscript: string) => void
  onParseTranscript: (textOverride?: string) => void
  onClearTranscript: () => void
}

export function TranscriptPanel({
  transcript,
  status,
  onTranscriptChange,
  onParseTranscript,
  onClearTranscript,
}: TranscriptPanelProps) {
  const [isEditing, setIsEditing] = useState(false)
  const snapshotBeforeEditRef = useRef('')

  const hasTranscript = transcript.trim().length > 0
  const isBusy = status === 'listening' || status === 'processing'

  const handleStartEdit = () => {
    snapshotBeforeEditRef.current = transcript
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    onTranscriptChange(snapshotBeforeEditRef.current)
    setIsEditing(false)
  }

  const handleApplyAndReparse = () => {
    if (!hasTranscript) return
    setIsEditing(false)
    onParseTranscript(transcript)
  }

  const handleClear = () => {
    setIsEditing(false)
    onClearTranscript()
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>Voice Transcript</CardTitle>
          <CardDescription>
            Simulated recognized text — edit or clear before confirming
          </CardDescription>
        </div>

        {hasTranscript ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {isEditing ? (
              <>
                <Button
                  variant="accent"
                  size="sm"
                  disabled={isBusy || !hasTranscript}
                  onClick={handleApplyAndReparse}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Apply</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleCancelEdit}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancel</span>
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => onParseTranscript(transcript)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Re-parse Draft</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleStartEdit}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleClear}
                  aria-label="Clear voice transcript"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </Button>
              </>
            )}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {!hasTranscript && !isEditing ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-canvas/60 px-4 py-8 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-50 text-navy-900">
              <AudioLines className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink-primary">
              No transcript captured yet
            </p>
            <p className="mt-1 max-w-xs text-xs text-ink-muted">
              Press{' '}
              <span className="font-medium text-ink-secondary">
                Start Recording
              </span>{' '}
              or pick a Demo Voice Sample above to populate text here.
            </p>
          </div>
        ) : isEditing ? (
          <div className="space-y-2.5">
            <label htmlFor="voice-transcript-editor" className="sr-only">
              Edit voice transcript
            </label>
            <textarea
              id="voice-transcript-editor"
              rows={3}
              value={transcript}
              onChange={(event) => onTranscriptChange(event.target.value)}
              className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm leading-relaxed text-ink-primary focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              placeholder="Enter or adjust the spoken bill command..."
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-ink-muted">
                Manual preview edits stay intact until you click Apply or
                Re-parse Draft.
              </p>
              <Button
                variant="outline"
                size="sm"
                disabled={isBusy || !hasTranscript}
                onClick={handleApplyAndReparse}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Re-parse Draft</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-canvas/70 p-4">
            <p className="text-sm leading-relaxed text-ink-primary">
              &ldquo;{transcript}&rdquo;
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
