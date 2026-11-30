import type { VoiceLanguageId } from '../types/index.ts'
import { toSpeechLocale } from './languageDetection.ts'
import { VoiceError } from './voiceErrorHandler.ts'

/**
 * Live (streaming) recognition through the browser Web Speech API.
 *
 * Use this for instant feedback and for Business Listening Mode. For higher accuracy on
 * Hindi/Hinglish/Kannada, record audio with `audioCapture.ts` and transcribe it through
 * `speechToText.ts` (Sarvam via a backend proxy).
 *
 * Platform limits (do not promise more than this in the UI):
 *  - Chrome/Edge/Android Chrome: supported, but audio goes to the browser vendor's cloud (needs internet).
 *  - Safari: partial. Firefox: not supported -> `isSupported === false`.
 *  - Recognition stops by itself after silence; `autoRestart` re-arms it while the user wants to listen.
 *  - Nothing keeps running when the tab is hidden or the screen locks.
 */

// Minimal structural typings - lib.dom does not ship the Web Speech API.
interface RecognitionAlternativeLike {
  transcript: string
  confidence: number
}
interface RecognitionResultLike {
  readonly length: number
  isFinal: boolean
  [index: number]: RecognitionAlternativeLike
}
interface RecognitionEventLike {
  resultIndex: number
  results: { readonly length: number; [index: number]: RecognitionResultLike }
}
interface RecognitionErrorEventLike {
  error: string
  message?: string
}
interface RecognitionInstanceLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: RecognitionErrorEventLike) => void) | null
  onresult: ((event: RecognitionEventLike) => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionConstructorLike = new () => RecognitionInstanceLike

function getRecognitionConstructor(): RecognitionConstructorLike | null {
  const scope = globalThis as unknown as {
    SpeechRecognition?: RecognitionConstructorLike
    webkitSpeechRecognition?: RecognitionConstructorLike
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionConstructor() !== null
}

export type RecognizerState = 'idle' | 'starting' | 'listening' | 'stopped' | 'error'

export interface FinalTranscript {
  text: string
  /** Provider confidence 0..1 (0 when the browser does not report it). */
  confidence: number
  alternatives: string[]
  language: VoiceLanguageId
}

export interface RecognizerOptions {
  language: VoiceLanguageId
  /** Keep listening across sentences (default true). */
  continuous?: boolean
  interimResults?: boolean
  maxAlternatives?: number
  /** Re-arm automatically when the browser ends the session (default true). */
  autoRestart?: boolean
  /** Give up after this many restarts inside `restartWindowMs` (default 6 in 10s). */
  maxRestarts?: number
  restartWindowMs?: number
  onStateChange?: (state: RecognizerState) => void
  onInterim?: (text: string) => void
  onFinal?: (result: FinalTranscript) => void
  onError?: (error: VoiceError) => void
}

export interface LiveRecognizer {
  readonly isSupported: boolean
  start(): void
  /** Graceful stop - a pending final result may still be delivered. */
  stop(): void
  /** Immediate stop, discarding pending results. */
  abort(): void
  setLanguage(language: VoiceLanguageId): void
  getState(): RecognizerState
  dispose(): void
}

function mapRecognitionError(code: string, message?: string): VoiceError | null {
  const detail = message ? `: ${message}` : ''
  switch (code) {
    case 'aborted':
      return null
    case 'no-speech':
      return new VoiceError('STT_NO_SPEECH', `No speech detected${detail}`)
    case 'audio-capture':
      return new VoiceError('MIC_NOT_FOUND', `No microphone available${detail}`)
    case 'not-allowed':
    case 'service-not-allowed':
      return new VoiceError('MIC_PERMISSION_DENIED', `Microphone or speech service blocked${detail}`)
    case 'network':
      return new VoiceError('STT_NETWORK', `Speech service unreachable${detail}`)
    case 'language-not-supported':
      return new VoiceError('STT_LANGUAGE_UNSUPPORTED', `Language not supported${detail}`)
    default:
      return new VoiceError('STT_PROVIDER_ERROR', `Speech recognition error "${code}"${detail}`)
  }
}

const FATAL_CODES = new Set([
  'MIC_PERMISSION_DENIED',
  'MIC_NOT_FOUND',
  'STT_LANGUAGE_UNSUPPORTED',
  'STT_UNSUPPORTED',
])

export function createBrowserRecognizer(options: RecognizerOptions): LiveRecognizer {
  const Ctor = getRecognitionConstructor()
  let language = options.language
  let state: RecognizerState = 'idle'

  const setState = (next: RecognizerState) => {
    if (state === next) return
    state = next
    options.onStateChange?.(next)
  }

  if (!Ctor) {
    return {
      isSupported: false,
      start() {
        setState('error')
        options.onError?.(
          new VoiceError('STT_UNSUPPORTED', 'Speech recognition is not supported in this browser.', {
            retryable: false,
          }),
        )
      },
      stop() {},
      abort() {},
      setLanguage(next) {
        language = next
      },
      getState: () => state,
      dispose() {},
    }
  }

  const autoRestart = options.autoRestart ?? true
  const maxRestarts = options.maxRestarts ?? 6
  const restartWindowMs = options.restartWindowMs ?? 10000

  let instance: RecognitionInstanceLike | null = null
  let wantListening = false
  let restartTimes: number[] = []
  let restartTimer: ReturnType<typeof setTimeout> | null = null

  function build(): RecognitionInstanceLike {
    const recognition = new Ctor!()
    recognition.lang = toSpeechLocale(language)
    recognition.continuous = options.continuous ?? true
    recognition.interimResults = options.interimResults ?? true
    recognition.maxAlternatives = options.maxAlternatives ?? 3

    recognition.onstart = () => setState('listening')

    recognition.onresult = (event) => {
      restartTimes = [] // healthy session: reset the restart-storm counter
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const best = result[0]
        if (!best) continue
        if (result.isFinal) {
          const alternatives: string[] = []
          for (let a = 0; a < result.length; a += 1) alternatives.push(result[a].transcript.trim())
          const text = best.transcript.trim()
          if (text) {
            options.onFinal?.({ text, confidence: best.confidence ?? 0, alternatives, language })
          }
        } else {
          interim += best.transcript
        }
      }
      if (interim.trim()) options.onInterim?.(interim.trim())
    }

    recognition.onerror = (event) => {
      const error = mapRecognitionError(event.error, event.message)
      if (!error) return
      // "no-speech" is routine in continuous listening - the restart loop handles it quietly.
      if (error.code === 'STT_NO_SPEECH' && wantListening) return
      if (FATAL_CODES.has(error.code)) {
        wantListening = false
        setState('error')
      }
      options.onError?.(error)
    }

    recognition.onend = () => {
      instance = null
      if (!wantListening) {
        if (state !== 'error') setState('stopped')
        return
      }
      if (!autoRestart) {
        wantListening = false
        setState('stopped')
        return
      }

      const nowMs = Date.now()
      restartTimes = restartTimes.filter((time) => nowMs - time < restartWindowMs)
      restartTimes.push(nowMs)
      if (restartTimes.length > maxRestarts) {
        wantListening = false
        setState('error')
        options.onError?.(
          new VoiceError('MIC_INTERRUPTED', 'Speech recognition kept stopping. Please tap to resume.'),
        )
        return
      }
      restartTimer = setTimeout(startInstance, 250)
    }

    return recognition
  }

  function startInstance() {
    restartTimer = null
    if (!wantListening || instance) return
    try {
      instance = build()
      instance.start()
    } catch (error) {
      instance = null
      // `start()` throws InvalidStateError if called while already started.
      if (state !== 'listening') {
        wantListening = false
        setState('error')
        options.onError?.(
          new VoiceError('STT_PROVIDER_ERROR', 'Could not start speech recognition.', { cause: error }),
        )
      }
    }
  }

  return {
    isSupported: true,

    start() {
      if (wantListening) return
      wantListening = true
      restartTimes = []
      setState('starting')
      startInstance()
    },

    stop() {
      wantListening = false
      if (restartTimer !== null) clearTimeout(restartTimer)
      restartTimer = null
      if (instance) instance.stop()
      else setState('stopped')
    },

    abort() {
      wantListening = false
      if (restartTimer !== null) clearTimeout(restartTimer)
      restartTimer = null
      if (instance) instance.abort()
      else setState('stopped')
    },

    setLanguage(next) {
      language = next
      if (instance && wantListening) {
        // Language is fixed per session: restart so the new locale takes effect.
        instance.onend = null
        instance.abort()
        instance = null
        startInstance()
      }
    },

    getState: () => state,

    dispose() {
      wantListening = false
      if (restartTimer !== null) clearTimeout(restartTimer)
      restartTimer = null
      if (instance) {
        instance.onend = null
        instance.abort()
        instance = null
      }
      setState('stopped')
    },
  }
}
