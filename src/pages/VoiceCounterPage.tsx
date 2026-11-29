import { useEffect, useRef, useState } from 'react'
import { Badge, PageHeader } from '../components/ui'
import {
  TransactionPreviewCard,
  TranscriptPanel,
  VoiceRecordingCard,
} from '../components/voice-counter'
import { DEMO_VOICE_PRESETS } from '../data/voiceCounter'
import { demoVoiceCounterService } from '../services'
import type {
  ConfirmedDemoTransaction,
  DemoVoicePreset,
  VoiceCounterStatus,
  VoiceDraftTransaction,
} from '../types'

export function VoiceCounterPage() {
  const [status, setStatus] = useState<VoiceCounterStatus>('idle')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [draft, setDraft] = useState<VoiceDraftTransaction | null>(null)
  const [hasManualEdits, setHasManualEdits] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmedTransaction, setConfirmedTransaction] =
    useState<ConfirmedDemoTransaction | null>(null)

  const nextPresetIndexRef = useRef(0)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (status !== 'listening') {
      return undefined
    }

    const timerId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1)
    }, 1000)

    return () => {
      window.clearInterval(timerId)
    }
  }, [status])

  const parseTranscriptText = async (textToParse: string) => {
    if (!textToParse.trim()) {
      setDraft(null)
      setHasManualEdits(false)
      setStatus('idle')
      return
    }

    setStatus('processing')
    setConfirmedTransaction(null)

    const parsed = await demoVoiceCounterService.parseTranscript(textToParse)
    if (!isMountedRef.current) return

    setDraft(parsed)
    setHasManualEdits(false)
    setStatus('completed')
  }

  const handleStartRecording = () => {
    if (status === 'listening' || status === 'processing') return

    setTranscript('')
    setActivePresetId(null)
    setConfirmedTransaction(null)
    setDraft(null)
    setHasManualEdits(false)
    setElapsedSeconds(0)
    setStatus('listening')
  }

  const handleStopRecording = async () => {
    if (status !== 'listening') return

    let targetTranscript = transcript.trim()

    if (!targetTranscript) {
      const preset =
        DEMO_VOICE_PRESETS[
          nextPresetIndexRef.current % DEMO_VOICE_PRESETS.length
        ]
      nextPresetIndexRef.current += 1
      targetTranscript = preset.transcript
      setTranscript(targetTranscript)
      setActivePresetId(preset.id)
    }

    await parseTranscriptText(targetTranscript)
  }

  const handleSelectPreset = async (preset: DemoVoicePreset) => {
    if (status === 'listening' || status === 'processing') return

    setElapsedSeconds(0)
    setActivePresetId(preset.id)
    setTranscript(preset.transcript)
    await parseTranscriptText(preset.transcript)
  }

  const handleClearTranscript = () => {
    setTranscript('')
    setActivePresetId(null)
    setDraft(null)
    setHasManualEdits(false)
    setConfirmedTransaction(null)
    setElapsedSeconds(0)
    setStatus('idle')
  }

  const handleManualDraftUpdate = (updated: VoiceDraftTransaction) => {
    setDraft(updated)
    setHasManualEdits(true)
  }

  const handleCancelPreview = () => {
    setDraft(null)
    setHasManualEdits(false)
    setConfirmedTransaction(null)
    setElapsedSeconds(0)
    setStatus('idle')
  }

  const handleConfirmTransaction = async () => {
    if (!draft || isSubmitting) return

    setIsSubmitting(true)
    const confirmation =
      await demoVoiceCounterService.submitDemoTransaction(draft)
    if (!isMountedRef.current) return

    setConfirmedTransaction(confirmation)
    setIsSubmitting(false)
  }

  const handleStartNew = () => {
    setTranscript('')
    setActivePresetId(null)
    setDraft(null)
    setHasManualEdits(false)
    setConfirmedTransaction(null)
    setElapsedSeconds(0)
    setStatus('idle')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Voice Counter"
        description="Create bills and record payments using your voice."
        badge={<Badge variant="amber">DEMO MODE</Badge>}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <VoiceRecordingCard
            status={status}
            elapsedSeconds={elapsedSeconds}
            presets={DEMO_VOICE_PRESETS}
            activePresetId={activePresetId}
            onStartRecording={handleStartRecording}
            onStopRecording={() => {
              void handleStopRecording()
            }}
            onSelectPreset={(preset) => {
              void handleSelectPreset(preset)
            }}
          />

          <TranscriptPanel
            transcript={transcript}
            status={status}
            onTranscriptChange={(nextText) => {
              setTranscript(nextText)
              setActivePresetId(null)
            }}
            onParseTranscript={(textOverride) => {
              void parseTranscriptText(textOverride ?? transcript)
            }}
            onClearTranscript={handleClearTranscript}
          />
        </div>

        <div className="lg:col-span-7">
          <TransactionPreviewCard
            draft={draft}
            status={status}
            isSubmitting={isSubmitting}
            hasManualEdits={hasManualEdits}
            confirmedTransaction={confirmedTransaction}
            onUpdateDraft={handleManualDraftUpdate}
            onConfirm={() => {
              void handleConfirmTransaction()
            }}
            onCancel={handleCancelPreview}
            onStartNew={handleStartNew}
          />
        </div>
      </div>
    </div>
  )
}
