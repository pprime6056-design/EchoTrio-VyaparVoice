import type { VoiceLanguageId } from '../types/index.ts'
import { toSpeechLocale } from './languageDetection.ts'
import { assessTranscriptNoise, normalizeTranscript } from './noiseHandler.ts'
import {
  VoiceError,
  fromHttpStatus,
  toVoiceError,
  withRetry,
  withTimeout,
  type RetryOptions,
} from './voiceErrorHandler.ts'

/**
 * Speech-to-text behind a provider interface (roadmap: "keep speech and LLM integrations
 * behind backend interfaces so providers can be changed").
 *
 * The browser NEVER holds a provider API key. `createRemoteSttProvider` posts audio to an
 * endpoint you control (a Supabase Edge Function) that authenticates the user's JWT and
 * forwards to the STT vendor (Sarvam AI as per the roadmap; verify current API and pricing).
 *
 * PROPOSED endpoint contract - to be agreed with Dinesh (see docs/integration-contracts-draft.md §5):
 *   POST {endpoint}            Authorization: Bearer <supabase user JWT>
 *   multipart/form-data:       audio=<file>, language_code=<hi-IN|kn-IN|en-IN|unknown>
 *   200 application/json:      { "transcript": string, "language"?: "en|hi|hinglish|kn", "confidence"?: number }
 */

export interface TranscriptionOptions {
  /** Expected language, or 'auto' to let the provider decide. */
  language: VoiceLanguageId | 'auto'
  signal?: AbortSignal
  /** Per-attempt timeout (default 15s). */
  timeoutMs?: number
}

export interface TranscriptionResult {
  transcript: string
  language: VoiceLanguageId | null
  /** 0..1, or null when the provider does not report one. */
  confidence: number | null
  provider: string
}

export interface SpeechToTextProvider {
  readonly name: string
  transcribe(audio: Blob, options: TranscriptionOptions): Promise<TranscriptionResult>
}

const LANGUAGES: readonly VoiceLanguageId[] = ['en', 'hi', 'hinglish', 'kn']

function providerLanguageCode(language: TranscriptionOptions['language']): string {
  return language === 'auto' ? 'unknown' : toSpeechLocale(language)
}

function extensionFor(mimeType: string): string {
  if (mimeType.includes('webm')) return 'webm'
  if (mimeType.includes('ogg')) return 'ogg'
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'm4a'
  if (mimeType.includes('wav')) return 'wav'
  return 'webm'
}

export interface RemoteSttProviderOptions {
  endpoint: string
  /** Returns the current Supabase access token. */
  getAccessToken: () => Promise<string | null> | string | null
  /** Injectable for tests. */
  fetchImpl?: typeof fetch
  name?: string
}

export function createRemoteSttProvider(config: RemoteSttProviderOptions): SpeechToTextProvider {
  const fetchImpl = config.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args))
  const providerName = config.name ?? 'remote-stt'

  return {
    name: providerName,

    async transcribe(audio, options) {
      const token = await config.getAccessToken()
      if (!token) {
        throw new VoiceError('BACKEND_AUTH', 'Sign in again to use voice.', { retryable: false })
      }

      return withTimeout(
        async (signal) => {
          const form = new FormData()
          form.append('audio', audio, `speech.${extensionFor(audio.type)}`)
          form.append('language_code', providerLanguageCode(options.language))

          let response: Response
          try {
            response = await fetchImpl(config.endpoint, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
              body: form,
              signal,
            })
          } catch (error) {
            throw toVoiceError(error, 'STT_NETWORK')
          }

          if (!response.ok) {
            throw fromHttpStatus(response.status, `Speech service responded ${response.status}.`)
          }

          let body: unknown
          try {
            body = await response.json()
          } catch (error) {
            throw new VoiceError('STT_PROVIDER_ERROR', 'Speech service returned invalid JSON.', {
              cause: error,
            })
          }
          return parseTranscriptionBody(body, providerName)
        },
        options.timeoutMs ?? 15000,
        'STT_TIMEOUT',
        options.signal,
      )
    },
  }
}

export function parseTranscriptionBody(body: unknown, provider: string): TranscriptionResult {
  const record = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  const transcript = [record.transcript, record.text].find(
    (value): value is string => typeof value === 'string',
  )
  if (transcript === undefined) {
    throw new VoiceError('STT_PROVIDER_ERROR', 'Speech service response had no transcript.')
  }
  const language = LANGUAGES.includes(record.language as VoiceLanguageId)
    ? (record.language as VoiceLanguageId)
    : null
  const confidence =
    typeof record.confidence === 'number' && record.confidence >= 0 && record.confidence <= 1
      ? record.confidence
      : null
  return { transcript: normalizeTranscript(transcript), language, confidence, provider }
}

/** Deterministic provider for development and tests (no network, no microphone needed). */
export function createMockSttProvider(
  script: readonly string[] | ((audio: Blob) => string),
  name = 'mock-stt',
): SpeechToTextProvider {
  let index = 0
  return {
    name,
    async transcribe(audio) {
      const transcript = typeof script === 'function' ? script(audio) : script[index++ % script.length]
      return { transcript, language: null, confidence: null, provider: name }
    },
  }
}

/** Tries providers in order; moves on only for retryable/provider-level failures. */
export function createFallbackSttProvider(
  providers: readonly SpeechToTextProvider[],
): SpeechToTextProvider {
  if (providers.length === 0) {
    throw new Error('createFallbackSttProvider needs at least one provider.')
  }
  return {
    name: providers.map((provider) => provider.name).join('>'),
    async transcribe(audio, options) {
      let lastError: VoiceError | null = null
      for (const provider of providers) {
        try {
          return await provider.transcribe(audio, options)
        } catch (error) {
          const voiceError = toVoiceError(error)
          lastError = voiceError
          if (voiceError.code === 'ABORTED' || voiceError.code === 'BACKEND_AUTH') throw voiceError
        }
      }
      throw lastError ?? new VoiceError('STT_PROVIDER_ERROR', 'All speech providers failed.')
    },
  }
}

/**
 * Transcribes with retry + timeout and rejects empty/noise-only transcripts with
 * `STT_EMPTY_TRANSCRIPT` so the UI can ask the user to repeat instead of parsing nothing.
 */
export async function transcribeAudio(
  provider: SpeechToTextProvider,
  audio: Blob,
  options: TranscriptionOptions,
  retry: RetryOptions = {},
): Promise<TranscriptionResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new VoiceError('OFFLINE', 'Offline: speech recognition needs an internet connection.')
  }
  if (audio.size === 0) {
    throw new VoiceError('STT_NO_SPEECH', 'The recording is empty.')
  }

  const result = await withRetry(() => provider.transcribe(audio, options), {
    retries: 1,
    ...retry,
    signal: options.signal ?? retry.signal,
  })

  if (assessTranscriptNoise(result.transcript).isNoise) {
    throw new VoiceError('STT_EMPTY_TRANSCRIPT', 'No usable speech was recognized.')
  }
  return result
}
