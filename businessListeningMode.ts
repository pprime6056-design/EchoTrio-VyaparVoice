import type { VoiceLanguageId } from '../types/index.ts'
import type { ConversationTurn, VoiceConversation } from './conversationHandler.ts'
import { createUtteranceDeduper, type UtteranceDeduper } from './duplicateDetector.ts'
import { detectIntent } from './intentDetection.ts'
import { assessTranscriptNoise, cleanTranscriptForParsing } from './noiseHandler.ts'
import {
  createBrowserRecognizer,
  type FinalTranscript,
  type LiveRecognizer,
  type RecognizerOptions,
} from './speechRecognition.ts'
import { extractAmount } from './transactionExtractor.ts'
import { isTransactionIntent, type VoiceIntent } from './transactionSchema.ts'
import { VoiceError, sleep, toVoiceError } from './voiceErrorHandler.ts'
import type { VoiceSpeaker } from './voiceResponse.ts'

/**
 * Business Listening Mode (roadmap Phase 9): continuous foreground listening that picks
 * business-relevant sentences out of ambient talk and routes them into the normal
 * confirm-before-save conversation.
 *
 * Honest limits (do NOT market beyond this):
 *  - Works only while the page is open and visible. Browsers suspend microphone/recognition
 *    when the tab is hidden, the screen locks or the OS reclaims the mic.
 *    This mode detects that, shows "interrupted", and resumes when the page is visible again.
 *  - Listening is always visible (`status`) and can be paused or stopped at any time.
 *  - Nothing is saved without a spoken or tapped confirmation.
 */

export type ListeningStatus =
  | 'off'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'paused'
  | 'interrupted'
  | 'error'

export type IgnoreReason = 'noise' | 'duplicate' | 'not_business_speech' | 'not_listening'

// ---------------------------------------------------------------------------
// Candidate detection
// ---------------------------------------------------------------------------

export interface BusinessCandidate {
  isCandidate: boolean
  /** 0..1 */
  score: number
  intent: VoiceIntent
  hasAmount: boolean
  reasons: string[]
}

/**
 * Decides whether a sentence overheard in the shop looks like a bookkeeping command.
 *  - Ledger entries need an action word AND an amount (customer is optional: expenses and
 *    cash sales have none).
 *  - Queries need a clear question word (e.g. "kitna", "how much").
 *  - Undo/reminder need two independent signals, because "light hata do" is also normal speech.
 */
export function detectBusinessCandidate(text: string): BusinessCandidate {
  const none = (reason: string, intent: VoiceIntent = 'UNKNOWN'): BusinessCandidate => ({
    isCandidate: false,
    score: 0,
    intent,
    hasAmount: false,
    reasons: [reason],
  })

  if (assessTranscriptNoise(text).isNoise) return none('noise')

  const cleaned = cleanTranscriptForParsing(text)
  const detection = detectIntent(cleaned)
  const { intent } = detection
  if (intent === 'UNKNOWN') return none('no_action_word')

  const hasAmount = extractAmount(cleaned).amount !== null
  const topScore = detection.scores[intent]
  const base = detection.confidence * 0.6 + (hasAmount ? 0.3 : 0) + 0.1
  const score = Math.round(Math.min(1, base) * 100) / 100
  const reasons = [`intent:${intent}`, hasAmount ? 'amount' : 'no_amount']

  let isCandidate = false
  if (isTransactionIntent(intent)) {
    isCandidate = hasAmount && detection.confidence >= 0.6
  } else if (intent === 'QUERY') {
    isCandidate = detection.confidence >= 0.7
  } else if (intent === 'UNDO' || intent === 'REMINDER') {
    isCandidate = topScore >= 5
  }

  return { isCandidate, score, intent, hasAmount, reasons }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

export interface BusinessListeningOptions {
  conversation: VoiceConversation
  language: VoiceLanguageId
  speaker?: VoiceSpeaker
  /** Injectable for tests / alternative STT. Defaults to the browser recognizer. */
  recognizerFactory?: (options: RecognizerOptions) => LiveRecognizer
  deduper?: UtteranceDeduper
  /** Pause when the tab is hidden (default true). */
  pauseWhenHidden?: boolean
  /** Resume automatically when the tab is visible again (default true). */
  autoResumeOnVisible?: boolean
  /** Consecutive recovery attempts before giving up (default 3). */
  maxRecoveryAttempts?: number
  onStatusChange?: (status: ListeningStatus) => void
  onTurn?: (turn: ConversationTurn) => void
  onIgnored?: (text: string, reason: IgnoreReason) => void
  onInterim?: (text: string) => void
  onError?: (error: VoiceError) => void
}

export interface BusinessListeningMode {
  start(): void
  pause(): void
  resume(): void
  stop(): void
  getStatus(): ListeningStatus
  setLanguage(language: VoiceLanguageId): void
  /** Feed a transcript from another source (e.g. blob STT). Returns null if filtered out. */
  ingestTranscript(
    text: string,
    meta?: { language?: VoiceLanguageId },
  ): Promise<ConversationTurn | null>
  /** Speak/emit a turn produced outside `ingestTranscript` (e.g. conversation timeouts). */
  deliverTurn(turn: ConversationTurn): Promise<void>
  dispose(): void
}

const FATAL_CODES = new Set(['MIC_PERMISSION_DENIED', 'MIC_NOT_FOUND', 'STT_UNSUPPORTED', 'STT_LANGUAGE_UNSUPPORTED'])

export function createBusinessListeningMode(options: BusinessListeningOptions): BusinessListeningMode {
  const {
    conversation,
    speaker,
    pauseWhenHidden = true,
    autoResumeOnVisible = true,
    maxRecoveryAttempts = 3,
  } = options
  const factory = options.recognizerFactory ?? createBrowserRecognizer
  const deduper = options.deduper ?? createUtteranceDeduper()
  const doc = (globalThis as { document?: Document }).document

  let language = options.language
  let status: ListeningStatus = 'off'
  let recognizer: LiveRecognizer | null = null
  let queue: Promise<unknown> = Promise.resolve()
  let recoveryAttempts = 0
  let resumeWhenVisible = false
  let disposed = false

  const setStatus = (next: ListeningStatus) => {
    if (status === next) return
    status = next
    options.onStatusChange?.(next)
  }

  function fatal(error: VoiceError) {
    recognizer?.abort()
    setStatus('error')
    options.onError?.(error)
  }

  async function recover(error: VoiceError) {
    if (disposed || status === 'off' || status === 'paused') return
    recoveryAttempts += 1
    if (recoveryAttempts > maxRecoveryAttempts) {
      fatal(new VoiceError('MIC_INTERRUPTED', 'Listening could not be recovered. Tap to start again.', { cause: error }))
      return
    }
    setStatus('interrupted')
    options.onError?.(error)
    try {
      await sleep(Math.min(4000, 500 * 2 ** (recoveryAttempts - 1)))
    } catch {
      return
    }
    if (disposed || status !== 'interrupted') return
    recognizer?.start()
  }

  function buildRecognizer(): LiveRecognizer {
    return factory({
      language,
      continuous: true,
      interimResults: true,
      onInterim: (text) => options.onInterim?.(text),
      onFinal: (result: FinalTranscript) => {
        recoveryAttempts = 0
        void api.ingestTranscript(result.text, { language: result.language })
      },
      onStateChange: (state) => {
        if (state === 'listening' && (status === 'interrupted' || status === 'off')) {
          if (status === 'interrupted') setStatus('listening')
        }
      },
      onError: (rawError) => {
        const error = toVoiceError(rawError)
        if (FATAL_CODES.has(error.code) || !error.retryable) {
          fatal(error)
          return
        }
        void recover(error)
      },
    })
  }

  async function speakTurn(turn: ConversationTurn) {
    if (!turn.spoken || !speaker || !speaker.isSupported) return
    // Stop listening while we talk so the app never transcribes its own voice.
    const wasListening = status === 'processing' || status === 'listening' || status === 'speaking'
    if (wasListening) recognizer?.abort()
    setStatus('speaking')
    try {
      await speaker.speak(turn.spoken, turn.language)
    } catch (error) {
      options.onError?.(toVoiceError(error, 'TTS_FAILED'))
    }
    if (disposed || status !== 'speaking') return
    setStatus('listening')
    recognizer?.start()
  }

  async function process(
    text: string,
    meta: { language?: VoiceLanguageId } | undefined,
  ): Promise<ConversationTurn | null> {
    if (status !== 'listening' && status !== 'processing' && status !== 'speaking') {
      options.onIgnored?.(text, 'not_listening')
      return null
    }
    if (assessTranscriptNoise(text).isNoise) {
      options.onIgnored?.(text, 'noise')
      return null
    }

    const awaitingReply = conversation.getState() !== 'idle'
    if (!awaitingReply) {
      if (deduper.isRepeat(text)) {
        options.onIgnored?.(text, 'duplicate')
        return null
      }
      if (!detectBusinessCandidate(text).isCandidate) {
        options.onIgnored?.(text, 'not_business_speech')
        return null
      }
    }

    setStatus('processing')
    const turn = await conversation.handleUtterance(text, { passive: true, language: meta?.language })
    if (turn.kind === 'ignored') {
      if (status === 'processing') setStatus('listening')
      return turn
    }
    options.onTurn?.(turn)
    await speakTurn(turn)
    if (status === 'processing') setStatus('listening')
    return turn
  }

  function onVisibilityChange() {
    if (!doc) return
    if (doc.visibilityState === 'hidden') {
      if (pauseWhenHidden && (status === 'listening' || status === 'processing' || status === 'speaking')) {
        resumeWhenVisible = true
        recognizer?.abort()
        setStatus('interrupted')
        options.onError?.(
          new VoiceError('MIC_INTERRUPTED', 'Listening pauses while the app is in the background.'),
        )
      }
    } else if (resumeWhenVisible) {
      resumeWhenVisible = false
      if (autoResumeOnVisible && status === 'interrupted') {
        setStatus('listening')
        recognizer?.start()
      }
    }
  }
  doc?.addEventListener('visibilitychange', onVisibilityChange)

  const api: BusinessListeningMode = {
    start() {
      if (disposed || status === 'listening' || status === 'processing' || status === 'speaking') return
      recognizer?.abort()
      recognizer = buildRecognizer()
      recoveryAttempts = 0
      deduper.reset()
      setStatus('listening')
      recognizer.start()
    },

    pause() {
      if (status === 'off' || status === 'paused') return
      recognizer?.abort()
      speaker?.cancel()
      resumeWhenVisible = false
      setStatus('paused')
    },

    resume() {
      if (status !== 'paused' && status !== 'interrupted' && status !== 'error') return
      if (!recognizer || status === 'error') recognizer = buildRecognizer()
      recoveryAttempts = 0
      setStatus('listening')
      recognizer.start()
    },

    stop() {
      if (status === 'off') return
      recognizer?.abort()
      speaker?.cancel()
      resumeWhenVisible = false
      if (conversation.getState() !== 'idle') conversation.cancelPending()
      setStatus('off')
    },

    getStatus: () => status,

    setLanguage(next) {
      language = next
      recognizer?.setLanguage(next)
    },

    ingestTranscript(text, meta) {
      // Serialize: a second sentence must not overlap the confirmation of the first.
      const run = queue.then(() => process(text, meta))
      queue = run.catch(() => undefined)
      return run
    },

    async deliverTurn(turn) {
      options.onTurn?.(turn)
      await speakTurn(turn)
    },

    dispose() {
      disposed = true
      recognizer?.abort()
      recognizer = null
      speaker?.cancel()
      doc?.removeEventListener('visibilitychange', onVisibilityChange)
      setStatus('off')
    },
  }

  return api
}
