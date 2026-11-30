import type { VoiceLanguageId } from '../types/index.ts'

/**
 * One error taxonomy for the whole voice pipeline (mic -> STT -> AI -> backend -> TTS),
 * with retry/timeout helpers and localized, shopkeeper-friendly messages.
 */

export type VoiceErrorCode =
  | 'MIC_UNSUPPORTED'
  | 'MIC_PERMISSION_DENIED'
  | 'MIC_NOT_FOUND'
  | 'MIC_IN_USE'
  | 'MIC_INTERRUPTED'
  | 'STT_UNSUPPORTED'
  | 'STT_NETWORK'
  | 'STT_TIMEOUT'
  | 'STT_NO_SPEECH'
  | 'STT_EMPTY_TRANSCRIPT'
  | 'STT_LANGUAGE_UNSUPPORTED'
  | 'STT_PROVIDER_ERROR'
  | 'AI_PARSE_ERROR'
  | 'BACKEND_REJECTED'
  | 'BACKEND_UNAVAILABLE'
  | 'BACKEND_AUTH'
  | 'OFFLINE'
  | 'TTS_UNSUPPORTED'
  | 'TTS_FAILED'
  | 'ABORTED'
  | 'UNKNOWN'

export type VoiceErrorAction = 'retry' | 'open_settings' | 'type_instead' | 'sign_in' | 'none'

const RETRYABLE: ReadonlySet<VoiceErrorCode> = new Set([
  'MIC_INTERRUPTED',
  'STT_NETWORK',
  'STT_TIMEOUT',
  'STT_NO_SPEECH',
  'STT_EMPTY_TRANSCRIPT',
  'STT_PROVIDER_ERROR',
  'BACKEND_UNAVAILABLE',
  'OFFLINE',
  'TTS_FAILED',
])

const ACTIONS: Record<VoiceErrorCode, VoiceErrorAction> = {
  MIC_UNSUPPORTED: 'type_instead',
  MIC_PERMISSION_DENIED: 'open_settings',
  MIC_NOT_FOUND: 'type_instead',
  MIC_IN_USE: 'retry',
  MIC_INTERRUPTED: 'retry',
  STT_UNSUPPORTED: 'type_instead',
  STT_NETWORK: 'retry',
  STT_TIMEOUT: 'retry',
  STT_NO_SPEECH: 'retry',
  STT_EMPTY_TRANSCRIPT: 'retry',
  STT_LANGUAGE_UNSUPPORTED: 'type_instead',
  STT_PROVIDER_ERROR: 'retry',
  AI_PARSE_ERROR: 'retry',
  BACKEND_REJECTED: 'none',
  BACKEND_UNAVAILABLE: 'retry',
  BACKEND_AUTH: 'sign_in',
  OFFLINE: 'retry',
  TTS_UNSUPPORTED: 'none',
  TTS_FAILED: 'none',
  ABORTED: 'none',
  UNKNOWN: 'retry',
}

export class VoiceError extends Error {
  readonly code: VoiceErrorCode
  readonly retryable: boolean
  readonly status: number | null
  override readonly cause: unknown

  constructor(
    code: VoiceErrorCode,
    message: string,
    options: { cause?: unknown; status?: number | null; retryable?: boolean } = {},
  ) {
    super(message)
    this.name = 'VoiceError'
    this.code = code
    this.retryable = options.retryable ?? RETRYABLE.has(code)
    this.status = options.status ?? null
    this.cause = options.cause
  }
}

export function isVoiceError(value: unknown): value is VoiceError {
  return value instanceof VoiceError
}

/** Maps an HTTP status from the STT/AI/backend proxy to a VoiceError. */
export function fromHttpStatus(status: number, message?: string): VoiceError {
  const text = message ?? `Request failed with status ${status}.`
  if (status === 401 || status === 403) {
    return new VoiceError('BACKEND_AUTH', text, { status, retryable: false })
  }
  if (status === 408 || status === 504) {
    return new VoiceError('STT_TIMEOUT', text, { status })
  }
  if (status === 429 || status >= 500) {
    return new VoiceError('BACKEND_UNAVAILABLE', text, { status, retryable: true })
  }
  return new VoiceError('BACKEND_REJECTED', text, { status, retryable: false })
}

/** Converts any thrown value (DOMException, TypeError from fetch, VoiceError...) to a VoiceError. */
export function toVoiceError(error: unknown, fallback: VoiceErrorCode = 'UNKNOWN'): VoiceError {
  if (error instanceof VoiceError) return error

  const name = (error as { name?: unknown } | null)?.name
  const message = error instanceof Error ? error.message : String(error ?? 'Unknown error')

  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return new VoiceError('MIC_PERMISSION_DENIED', message, { cause: error })
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return new VoiceError('MIC_NOT_FOUND', message, { cause: error })
    case 'NotReadableError':
    case 'TrackStartError':
      return new VoiceError('MIC_IN_USE', message, { cause: error })
    case 'AbortError':
      return new VoiceError('ABORTED', message, { cause: error, retryable: false })
    case 'TimeoutError':
      return new VoiceError('STT_TIMEOUT', message, { cause: error })
    default:
      break
  }

  if (error instanceof TypeError && /fetch|network|load failed/i.test(message)) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return new VoiceError(offline ? 'OFFLINE' : 'STT_NETWORK', message, { cause: error })
  }

  return new VoiceError(fallback, message, { cause: error })
}

type MessageTable = Record<VoiceLanguageId, string>

const MESSAGES: Record<VoiceErrorCode, MessageTable> = {
  MIC_UNSUPPORTED: {
    en: 'This browser cannot use the microphone. Please type the entry instead.',
    hi: 'यह ब्राउज़र माइक्रोफ़ोन इस्तेमाल नहीं कर सकता। कृपया एंट्री टाइप करें।',
    hinglish: 'Ye browser microphone use nahi kar sakta. Kripya entry type karein.',
    kn: 'ಈ ಬ್ರೌಸರ್ ಮೈಕ್ರೋಫೋನ್ ಬಳಸಲು ಸಾಧ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಎಂಟ್ರಿ ಟೈಪ್ ಮಾಡಿ.',
  },
  MIC_PERMISSION_DENIED: {
    en: 'Microphone access is blocked. Allow the microphone in your browser settings and try again.',
    hi: 'माइक्रोफ़ोन की अनुमति बंद है। ब्राउज़र सेटिंग में माइक्रोफ़ोन चालू करके दोबारा कोशिश करें।',
    hinglish: 'Microphone ki permission band hai. Browser settings mein microphone allow karke dobara try karein.',
    kn: 'ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ನಲ್ಲಿ ಅನುಮತಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
  MIC_NOT_FOUND: {
    en: 'No microphone was found on this device.',
    hi: 'इस डिवाइस पर कोई माइक्रोफ़ोन नहीं मिला।',
    hinglish: 'Is device par koi microphone nahi mila.',
    kn: 'ಈ ಸಾಧನದಲ್ಲಿ ಮೈಕ್ರೋಫೋನ್ ಕಂಡುಬಂದಿಲ್ಲ.',
  },
  MIC_IN_USE: {
    en: 'The microphone is being used by another app. Close it and try again.',
    hi: 'माइक्रोफ़ोन किसी और ऐप में इस्तेमाल हो रहा है। उसे बंद करके दोबारा कोशिश करें।',
    hinglish: 'Microphone kisi aur app mein use ho raha hai. Use band karke dobara try karein.',
    kn: 'ಮೈಕ್ರೋಫೋನ್ ಬೇರೆ ಆ್ಯಪ್‌ನಲ್ಲಿ ಬಳಕೆಯಲ್ಲಿದೆ. ಅದನ್ನು ಮುಚ್ಚಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
  MIC_INTERRUPTED: {
    en: 'Listening was interrupted. Tap to resume.',
    hi: 'सुनना बीच में रुक गया। फिर से शुरू करने के लिए टैप करें।',
    hinglish: 'Listening beech mein ruk gayi. Resume karne ke liye tap karein.',
    kn: 'ಆಲಿಸುವುದು ಮಧ್ಯದಲ್ಲಿ ನಿಂತಿತು. ಮತ್ತೆ ಆರಂಭಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ.',
  },
  STT_UNSUPPORTED: {
    en: 'Speech recognition is not available in this browser. Please type the entry instead.',
    hi: 'इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। कृपया एंट्री टाइप करें।',
    hinglish: 'Is browser mein speech recognition available nahi hai. Kripya entry type karein.',
    kn: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಎಂಟ್ರಿ ಟೈಪ್ ಮಾಡಿ.',
  },
  STT_NETWORK: {
    en: 'Could not reach the speech service. Check your internet connection.',
    hi: 'आवाज़ सेवा से संपर्क नहीं हो सका। इंटरनेट कनेक्शन जाँचें।',
    hinglish: 'Speech service se connect nahi ho paya. Internet connection check karein.',
    kn: 'ಧ್ವನಿ ಸೇವೆಯನ್ನು ತಲುಪಲಾಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.',
  },
  STT_TIMEOUT: {
    en: 'The speech service took too long. Please try again.',
    hi: 'आवाज़ सेवा में बहुत देर लगी। कृपया दोबारा कोशिश करें।',
    hinglish: 'Speech service mein bahut der lagi. Kripya dobara try karein.',
    kn: 'ಧ್ವನಿ ಸೇವೆಗೆ ಹೆಚ್ಚು ಸಮಯ ಹಿಡಿಯಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
  STT_NO_SPEECH: {
    en: 'I did not hear anything. Please speak again.',
    hi: 'कुछ सुनाई नहीं दिया। कृपया फिर से बोलें।',
    hinglish: 'Kuch sunai nahi diya. Kripya phir se bolein.',
    kn: 'ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
  },
  STT_EMPTY_TRANSCRIPT: {
    en: 'I could not make out what you said. Please speak again.',
    hi: 'मैं समझ नहीं पाया कि आपने क्या कहा। कृपया फिर से बोलें।',
    hinglish: 'Main samajh nahi paya aapne kya kaha. Kripya phir se bolein.',
    kn: 'ನೀವು ಹೇಳಿದ್ದು ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
  },
  STT_LANGUAGE_UNSUPPORTED: {
    en: 'This language is not supported for voice here. Please type the entry.',
    hi: 'इस भाषा में आवाज़ अभी समर्थित नहीं है। कृपया एंट्री टाइप करें।',
    hinglish: 'Is language mein voice abhi supported nahi hai. Kripya entry type karein.',
    kn: 'ಈ ಭಾಷೆಯಲ್ಲಿ ಧ್ವನಿ ಬೆಂಬಲವಿಲ್ಲ. ದಯವಿಟ್ಟು ಎಂಟ್ರಿ ಟೈಪ್ ಮಾಡಿ.',
  },
  STT_PROVIDER_ERROR: {
    en: 'The speech service had a problem. Please try again.',
    hi: 'आवाज़ सेवा में समस्या आई। कृपया दोबारा कोशिश करें।',
    hinglish: 'Speech service mein problem aayi. Kripya dobara try karein.',
    kn: 'ಧ್ವನಿ ಸೇವೆಯಲ್ಲಿ ಸಮಸ್ಯೆ ಉಂಟಾಯಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
  AI_PARSE_ERROR: {
    en: 'I could not understand that entry. Please say it again.',
    hi: 'मैं यह एंट्री समझ नहीं पाया। कृपया फिर से बोलें।',
    hinglish: 'Main ye entry samajh nahi paya. Kripya phir se bolein.',
    kn: 'ಈ ಎಂಟ್ರಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
  },
  BACKEND_REJECTED: {
    en: 'The entry was rejected and was not saved. Please check the details.',
    hi: 'एंट्री अस्वीकार हुई और सेव नहीं हुई। कृपया विवरण जाँचें।',
    hinglish: 'Entry reject ho gayi aur save nahi hui. Kripya details check karein.',
    kn: 'ಎಂಟ್ರಿ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ ಮತ್ತು ಉಳಿಸಿಲ್ಲ. ದಯವಿಟ್ಟು ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  },
  BACKEND_UNAVAILABLE: {
    en: 'Could not save right now. Nothing was lost - say yes to try again.',
    hi: 'अभी सेव नहीं हो सका। कुछ खोया नहीं है - दोबारा कोशिश के लिए हाँ बोलें।',
    hinglish: 'Abhi save nahi ho paya. Kuch khoya nahi hai - dobara try ke liye haan bolein.',
    kn: 'ಈಗ ಉಳಿಸಲಾಗಲಿಲ್ಲ. ಏನೂ ಕಳೆದುಹೋಗಿಲ್ಲ - ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು ಹೌದು ಎನ್ನಿ.',
  },
  BACKEND_AUTH: {
    en: 'Your session has expired. Please sign in again.',
    hi: 'आपका सत्र समाप्त हो गया है। कृपया फिर से साइन इन करें।',
    hinglish: 'Aapka session expire ho gaya hai. Kripya phir se sign in karein.',
    kn: 'ನಿಮ್ಮ ಸೆಷನ್ ಮುಗಿದಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  },
  OFFLINE: {
    en: 'You are offline. Voice needs internet to understand speech.',
    hi: 'आप ऑफ़लाइन हैं। आवाज़ समझने के लिए इंटरनेट चाहिए।',
    hinglish: 'Aap offline hain. Voice samajhne ke liye internet chahiye.',
    kn: 'ನೀವು ಆಫ್‌ಲೈನ್ ಇದ್ದೀರಿ. ಧ್ವನಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಇಂಟರ್ನೆಟ್ ಬೇಕು.',
  },
  TTS_UNSUPPORTED: {
    en: 'Spoken replies are not available here. Replies will show on screen.',
    hi: 'यहाँ बोलकर जवाब उपलब्ध नहीं है। जवाब स्क्रीन पर दिखेंगे।',
    hinglish: 'Yahan bolkar jawab available nahi hai. Jawab screen par dikhenge.',
    kn: 'ಇಲ್ಲಿ ಮಾತಿನ ಉತ್ತರ ಲಭ್ಯವಿಲ್ಲ. ಉತ್ತರಗಳು ಪರದೆಯಲ್ಲಿ ಕಾಣುತ್ತವೆ.',
  },
  TTS_FAILED: {
    en: 'Could not speak the reply. It is shown on screen.',
    hi: 'जवाब बोला नहीं जा सका। वह स्क्रीन पर दिख रहा है।',
    hinglish: 'Jawab bola nahi ja saka. Wo screen par dikh raha hai.',
    kn: 'ಉತ್ತರವನ್ನು ಹೇಳಲಾಗಲಿಲ್ಲ. ಅದು ಪರದೆಯಲ್ಲಿದೆ.',
  },
  ABORTED: {
    en: 'Cancelled.',
    hi: 'रद्द किया गया।',
    hinglish: 'Cancel kiya gaya.',
    kn: 'ರದ್ದುಪಡಿಸಲಾಗಿದೆ.',
  },
  UNKNOWN: {
    en: 'Something went wrong. Please try again.',
    hi: 'कुछ गड़बड़ हो गई। कृपया दोबारा कोशिश करें।',
    hinglish: 'Kuch gadbad ho gayi. Kripya dobara try karein.',
    kn: 'ಏನೋ ತಪ್ಪಾಯಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
}

export interface VoiceErrorDescription {
  code: VoiceErrorCode
  message: string
  retryable: boolean
  action: VoiceErrorAction
}

export function describeVoiceError(
  error: unknown,
  language: VoiceLanguageId = 'en',
): VoiceErrorDescription {
  const voiceError = toVoiceError(error)
  return {
    code: voiceError.code,
    message: MESSAGES[voiceError.code][language],
    retryable: voiceError.retryable,
    action: ACTIONS[voiceError.code],
  }
}

export function getVoiceErrorMessage(code: VoiceErrorCode, language: VoiceLanguageId): string {
  return MESSAGES[code][language]
}

// ---------------------------------------------------------------------------
// Retry / timeout
// ---------------------------------------------------------------------------

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new VoiceError('ABORTED', 'Aborted.', { retryable: false }))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new VoiceError('ABORTED', 'Aborted.', { retryable: false }))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export interface RetryOptions {
  /** Retries after the first attempt (default 2 -> up to 3 attempts). */
  retries?: number
  baseDelayMs?: number
  maxDelayMs?: number
  signal?: AbortSignal
  /** Override the default `error.retryable` check. */
  shouldRetry?: (error: VoiceError, attempt: number) => boolean
  onRetry?: (error: VoiceError, attempt: number, delayMs: number) => void
  /** Injectable for tests. */
  sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>
}

/**
 * Runs `task` with exponential backoff + jitter. Only retryable VoiceErrors are retried.
 * Callers that write to the ledger MUST reuse the same idempotency key across attempts.
 */
export async function withRetry<T>(
  task: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 2
  const baseDelayMs = options.baseDelayMs ?? 400
  const maxDelayMs = options.maxDelayMs ?? 4000
  const wait = options.sleepFn ?? sleep

  let attempt = 0
  for (;;) {
    try {
      return await task(attempt)
    } catch (rawError) {
      const error = toVoiceError(rawError)
      const canRetry =
        attempt < retries &&
        error.code !== 'ABORTED' &&
        (options.shouldRetry ? options.shouldRetry(error, attempt) : error.retryable)
      if (!canRetry) throw error

      const delayMs = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt) * (0.75 + Math.random() * 0.5)
      options.onRetry?.(error, attempt + 1, delayMs)
      await wait(delayMs, options.signal)
      attempt += 1
    }
  }
}

export async function withTimeout<T>(
  task: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  code: VoiceErrorCode = 'STT_TIMEOUT',
  parentSignal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onParentAbort = () => controller.abort()
  parentSignal?.addEventListener('abort', onParentAbort, { once: true })

  try {
    return await task(controller.signal)
  } catch (error) {
    if (timedOut) {
      throw new VoiceError(code, `Timed out after ${timeoutMs}ms.`, { cause: error })
    }
    throw toVoiceError(error)
  } finally {
    clearTimeout(timer)
    parentSignal?.removeEventListener('abort', onParentAbort)
  }
}
