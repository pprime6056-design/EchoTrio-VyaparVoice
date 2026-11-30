
import { useEffect, useRef, useState } from 'react'
import { Badge, PageHeader } from '../components/ui'
import {
  TransactionPreviewCard,
  TranscriptPanel,
  VoiceRecordingCard,
} from '../components/voice-counter'
import { DEMO_VOICE_PRESETS } from '../data/voiceCounter'
import { demoVoiceCounterService } from '../services'
import { recordSupabaseVoiceTransaction } from '../services/supabaseTransactionsService'
import { useAuth } from '../hooks'
import type {
  ConfirmedDemoTransaction,
  DemoVoicePreset,
  VoiceCounterStatus,
  VoiceDraftTransaction,
} from '../types'

type SpeechRecognitionResultLike = {
  isFinal: boolean
  [index: number]: {
    transcript: string
  }
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

type SpeechRecognitionErrorEventLike = {
  error: string
  message?: string
}

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

export function VoiceCounterPage() {
  const { session } = useAuth()

  const [submissionError, setSubmissionError] = useState<string | null>(null)
  const [status, setStatus] = useState<VoiceCounterStatus>('idle')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [draft, setDraft] = useState<VoiceDraftTransaction | null>(null)
  const [hasManualEdits, setHasManualEdits] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmedTransaction, setConfirmedTransaction] =
    useState<ConfirmedDemoTransaction | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const transcriptRef = useRef('')
  const shouldProcessOnEndRef = useRef(false)
  const isMountedRef = useRef(true)

  // Keep transcript ref synchronized with state
  const updateTranscript = (value: string) => {
    transcriptRef.current = value
    setTranscript(value)
  }

  // Track whether this component is mounted
  useEffect(() => {
    isMountedRef.current = true

    return () => {
      isMountedRef.current = false
      shouldProcessOnEndRef.current = false

      try {
        recognitionRef.current?.abort()
      } catch {
        // Ignore cleanup errors
      }

      recognitionRef.current = null
    }
  }, [])

  // Recording timer
  useEffect(() => {
    if (status !== 'listening') {
      return undefined
    }

    const timerId = window.setInterval(() => {
      setElapsedSeconds((previous) => previous + 1)
    }, 1000)

    return () => {
      window.clearInterval(timerId)
    }
  }, [status])

  // Parse actual transcript
  const parseTranscriptText = async (textToParse: string) => {
    if (!textToParse.trim()) {
      setDraft(null)
      setHasManualEdits(false)
      setSubmissionError('No speech was detected. Please try recording again.')
      setStatus('idle')
      return
    }

    setStatus('processing')
    setConfirmedTransaction(null)
    setSubmissionError(null)

    try {
      const parsed =
        await demoVoiceCounterService.parseTranscript(textToParse)

      if (!isMountedRef.current) return

      setDraft(parsed)
      setHasManualEdits(false)
      setStatus('completed')
    } catch (error) {
      if (!isMountedRef.current) return

      setSubmissionError(
        error instanceof Error
          ? error.message
          : 'Unable to process the transcript.',
      )

      setDraft(null)
      setStatus('idle')
    }
  }

  // Start actual browser speech recognition
  const handleStartRecording = () => {
    if (status === 'listening' || status === 'processing') return

    const speechWindow = window as SpeechWindow

    const SpeechRecognitionAPI =
      speechWindow.SpeechRecognition ??
      speechWindow.webkitSpeechRecognition

    if (!SpeechRecognitionAPI) {
      setSubmissionError(
        'Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge, or type your transcript manually.',
      )
      setStatus('idle')
      return
    }

    setTranscript('')
    transcriptRef.current = ''
    setActivePresetId(null)
    setConfirmedTransaction(null)
    setDraft(null)
    setHasManualEdits(false)
    setSubmissionError(null)
    setElapsedSeconds(0)
    shouldProcessOnEndRef.current = false

    const recognition = new SpeechRecognitionAPI()

    // Hindi recognition is a reasonable starting point for Hinglish.
    recognition.lang = 'hi-IN'
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onstart = () => {
      if (!isMountedRef.current) return
      setStatus('listening')
    }

    recognition.onresult = (event) => {
      if (!isMountedRef.current) return

      let completeTranscript = ''

      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index]
        const spokenText = result?.[0]?.transcript ?? ''

        completeTranscript += spokenText

        if (result?.isFinal) {
          completeTranscript += ' '
        }
      }

      updateTranscript(completeTranscript.trim())
    }

    recognition.onerror = (event) => {
      if (!isMountedRef.current) return

      shouldProcessOnEndRef.current = false

      let message = 'Speech recognition failed. Please try again.'

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        message =
          'Microphone permission was denied. Allow microphone access in Chrome site settings and try again.'
      } else if (event.error === 'no-speech') {
        message =
          'No speech was detected. Speak clearly after recording starts.'
      } else if (event.error === 'network') {
        message =
          'Speech recognition requires an internet connection. Check your connection and try again.'
      } else if (event.error === 'audio-capture') {
        message =
          'No microphone was detected. Connect or enable a microphone and try again.'
      }

      setSubmissionError(message)
      setStatus('idle')
    }

    recognition.onend = () => {
      recognitionRef.current = null

      if (!isMountedRef.current) return

      if (shouldProcessOnEndRef.current) {
        shouldProcessOnEndRef.current = false

        void parseTranscriptText(transcriptRef.current)
      } else {
        setStatus('idle')
      }
    }

    recognitionRef.current = recognition

    try {
      setStatus('listening')
      recognition.start()
    } catch (error) {
      recognitionRef.current = null
      setStatus('idle')
      setSubmissionError(
        error instanceof Error
          ? error.message
          : 'Could not start microphone recognition.',
      )
    }
  }

  // Stop actual speech recognition and process the captured speech
  const handleStopRecording = () => {
    if (status !== 'listening') return

    const recognition = recognitionRef.current

    if (!recognition) {
      void parseTranscriptText(transcriptRef.current)
      return
    }

    shouldProcessOnEndRef.current = true
    setStatus('processing')

    try {
      recognition.stop()
    } catch {
      shouldProcessOnEndRef.current = false
      recognitionRef.current = null
      void parseTranscriptText(transcriptRef.current)
    }
  }

  // Select a demo voice preset manually
  const handleSelectPreset = async (preset: DemoVoicePreset) => {
    if (status === 'listening' || status === 'processing') return

    setElapsedSeconds(0)
    setSubmissionError(null)
    setActivePresetId(preset.id)
    updateTranscript(preset.transcript)

    await parseTranscriptText(preset.transcript)
  }

  // Clear transcript and preview
  const handleClearTranscript = () => {
    shouldProcessOnEndRef.current = false

    try {
      recognitionRef.current?.abort()
    } catch {
      // Ignore recognition cleanup errors
    }

    recognitionRef.current = null

    updateTranscript('')
    setActivePresetId(null)
    setDraft(null)
    setHasManualEdits(false)
    setConfirmedTransaction(null)
    setSubmissionError(null)
    setElapsedSeconds(0)
    setStatus('idle')
  }

  // Update draft manually
  const handleManualDraftUpdate = (
    updated: VoiceDraftTransaction,
  ) => {
    setDraft(updated)
    setHasManualEdits(true)
    setSubmissionError(null)
  }

  // Cancel preview
  const handleCancelPreview = () => {
    setDraft(null)
    setHasManualEdits(false)
    setConfirmedTransaction(null)
    setSubmissionError(null)
    setElapsedSeconds(0)
    setStatus('idle')
  }

  // Save transaction to Supabase
  const handleConfirmTransaction = async () => {
    if (!draft || isSubmitting) return

    const liveShopId =
      session?.mode === 'supabase' ? session.shopId : undefined

    setIsSubmitting(true)
    setSubmissionError(null)

    try {
      // Signed-in shops save to Supabase; demo workspace records in memory.
      const confirmation = liveShopId
        ? await recordSupabaseVoiceTransaction(liveShopId, draft)
        : await demoVoiceCounterService.submitDemoTransaction(draft)

      if (!isMountedRef.current) return

      setConfirmedTransaction(confirmation)
    } catch (error) {
      if (!isMountedRef.current) return

      setSubmissionError(
        error instanceof Error
          ? error.message
          : 'Unable to save transaction.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false)
      }
    }
  }

  // Start a new transaction
  const handleStartNew = () => {
    updateTranscript('')
    setActivePresetId(null)
    setDraft(null)
    setHasManualEdits(false)
    setConfirmedTransaction(null)
    setSubmissionError(null)
    setElapsedSeconds(0)
    setStatus('idle')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Voice Counter"
        description="Speak naturally to create bills and record payments."
        badge={
          session?.mode === 'supabase' ? (
            <Badge variant="emerald">LIVE DATABASE</Badge>
          ) : (
            <Badge variant="amber">DEMO MODE</Badge>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Voice controls */}
        <div className="space-y-6 lg:col-span-5">
          <VoiceRecordingCard
            status={status}
            elapsedSeconds={elapsedSeconds}
            presets={DEMO_VOICE_PRESETS}
            activePresetId={activePresetId}
            onStartRecording={handleStartRecording}
            onStopRecording={() => {
              handleStopRecording()
            }}
            onSelectPreset={(preset) => {
              void handleSelectPreset(preset)
            }}
          />

          {/* Transcript */}
          <TranscriptPanel
            transcript={transcript}
            status={status}
            onTranscriptChange={(nextText) => {
              updateTranscript(nextText)
              setActivePresetId(null)
              setSubmissionError(null)
            }}
            onParseTranscript={(textOverride) => {
              void parseTranscriptText(
                textOverride ?? transcriptRef.current,
              )
            }}
            onClearTranscript={handleClearTranscript}
          />
        </div>

        {/* Transaction preview and confirmation */}
        <div className="lg:col-span-7">
          {submissionError ? (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {submissionError}
            </div>
          ) : null}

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
