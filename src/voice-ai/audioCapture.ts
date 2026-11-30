import { createSilenceDetector, rmsFromByteTimeDomain } from './noiseHandler.ts'
import { VoiceError, toVoiceError } from './voiceErrorHandler.ts'

/**
 * Microphone permission, audio capture and stream handling (roadmap Unit 5.1).
 *
 *  - Capture starts ONLY from an explicit user action; permission is requested at that moment.
 *  - Recording state is always observable (`onStateChange`) so the UI can show a listening indicator.
 *  - Audio is kept in memory only until `stop()` returns it. Nothing is persisted or uploaded here;
 *    raw-audio retention is off by default (roadmap principle).
 *  - Device unplug / OS interruption surfaces as `MIC_INTERRUPTED`, never as silent failure.
 */

export type MicrophonePermission = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unknown'

export type AudioCaptureState =
  | 'idle'
  | 'requesting_permission'
  | 'recording'
  | 'paused'
  | 'stopped'
  | 'error'

export interface AudioRecording {
  blob: Blob
  mimeType: string
  durationMs: number
}

export interface AudioCaptureOptions {
  /** Preferred container/codec, first supported wins. */
  mimeTypes?: readonly string[]
  /** Hard stop to bound memory and cost (default 30s). */
  maxDurationMs?: number
  /** Emit chunks every N ms via `onChunk` (for streaming STT). Omit for a single final blob. */
  timesliceMs?: number
  /** Auto-stop after this much silence once speech was heard (null disables, default 2500ms). */
  silenceAutoStopMs?: number | null
  /** Level meter refresh interval (default 80ms). */
  levelIntervalMs?: number
  onStateChange?: (state: AudioCaptureState) => void
  /** 0..1 RMS level for waveform / listening indicator. */
  onLevel?: (level: number) => void
  onChunk?: (chunk: Blob) => void
  onError?: (error: VoiceError) => void
  /** Called when recording ended by itself ('max_duration' | 'silence'). */
  onAutoStop?: (reason: 'max_duration' | 'silence', recording: AudioRecording) => void
}

export interface AudioCapture {
  start(): Promise<void>
  pause(): void
  resume(): void
  /** Stops recording and resolves with the captured audio. */
  stop(): Promise<AudioRecording>
  /** Stops and discards everything. */
  cancel(): void
  getState(): AudioCaptureState
  dispose(): void
}

const DEFAULT_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
] as const

export function isAudioCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  )
}

export async function queryMicrophonePermission(): Promise<MicrophonePermission> {
  if (!isAudioCaptureSupported()) return 'unsupported'
  try {
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName })
    return status.state === 'granted' || status.state === 'denied' || status.state === 'prompt'
      ? status.state
      : 'unknown'
  } catch {
    // Safari/Firefox do not expose the microphone permission via the Permissions API.
    return 'unknown'
  }
}

/**
 * Triggers the browser permission prompt (call from a click handler) and releases the mic
 * immediately. Throws a VoiceError (`MIC_PERMISSION_DENIED`, `MIC_NOT_FOUND`, ...).
 */
export async function requestMicrophonePermission(): Promise<void> {
  if (!isAudioCaptureSupported()) {
    throw new VoiceError('MIC_UNSUPPORTED', 'Microphone capture is not supported in this browser.')
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((track) => track.stop())
  } catch (error) {
    throw toVoiceError(error, 'MIC_PERMISSION_DENIED')
  }
}

export function pickSupportedMimeType(candidates: readonly string[] = DEFAULT_MIME_TYPES): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return ''
  }
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

export function createAudioCapture(options: AudioCaptureOptions = {}): AudioCapture {
  const maxDurationMs = options.maxDurationMs ?? 30000
  const silenceAutoStopMs = options.silenceAutoStopMs === undefined ? 2500 : options.silenceAutoStopMs
  const levelIntervalMs = options.levelIntervalMs ?? 80

  let state: AudioCaptureState = 'idle'
  let stream: MediaStream | null = null
  let recorder: MediaRecorder | null = null
  let audioContext: AudioContext | null = null
  let analyser: AnalyserNode | null = null
  let levelTimer: ReturnType<typeof setInterval> | null = null
  let maxTimer: ReturnType<typeof setTimeout> | null = null
  let chunks: Blob[] = []
  let startedAt = 0
  let pausedAt = 0
  let pausedTotal = 0
  let mimeType = ''
  let stopWaiter: ((recording: AudioRecording) => void) | null = null
  let discardOnStop = false
  const silenceDetector = createSilenceDetector({ silenceTimeoutMs: silenceAutoStopMs ?? 2500 })

  const setState = (next: AudioCaptureState) => {
    if (state === next) return
    state = next
    options.onStateChange?.(next)
  }

  const fail = (error: VoiceError) => {
    cleanup()
    setState('error')
    options.onError?.(error)
  }

  const elapsedMs = () => {
    const now = performance.now()
    const currentPause = state === 'paused' ? now - pausedAt : 0
    return Math.max(0, now - startedAt - pausedTotal - currentPause)
  }

  function cleanup() {
    if (levelTimer !== null) clearInterval(levelTimer)
    if (maxTimer !== null) clearTimeout(maxTimer)
    levelTimer = null
    maxTimer = null
    stream?.getTracks().forEach((track) => {
      track.onended = null
      track.stop()
    })
    stream = null
    if (audioContext && audioContext.state !== 'closed') {
      void audioContext.close().catch(() => undefined)
    }
    audioContext = null
    analyser = null
    recorder = null
    silenceDetector.reset()
  }

  function startLevelMeter() {
    if (!stream) return
    const AudioContextCtor =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextCtor) return
    try {
      audioContext = new AudioContextCtor()
      analyser = audioContext.createAnalyser()
      analyser.fftSize = 1024
      audioContext.createMediaStreamSource(stream).connect(analyser)
    } catch {
      return // Level meter is cosmetic; recording continues without it.
    }

    const buffer = new Uint8Array(analyser.fftSize)
    levelTimer = setInterval(() => {
      if (!analyser || state !== 'recording') return
      analyser.getByteTimeDomainData(buffer)
      const level = rmsFromByteTimeDomain(buffer)
      options.onLevel?.(Math.min(1, level * 3))

      if (silenceAutoStopMs !== null && silenceDetector.update(level, performance.now()).shouldAutoStop) {
        void autoStop('silence')
      }
    }, levelIntervalMs)
  }

  async function autoStop(reason: 'max_duration' | 'silence') {
    if (state !== 'recording' && state !== 'paused') return
    try {
      const recording = await api.stop()
      options.onAutoStop?.(reason, recording)
    } catch (error) {
      fail(toVoiceError(error))
    }
  }

  const api: AudioCapture = {
    async start() {
      if (state === 'recording' || state === 'paused' || state === 'requesting_permission') return
      if (!isAudioCaptureSupported()) {
        const error = new VoiceError('MIC_UNSUPPORTED', 'Microphone capture is not supported.')
        fail(error)
        throw error
      }

      setState('requesting_permission')
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
      } catch (error) {
        const voiceError = toVoiceError(error, 'MIC_PERMISSION_DENIED')
        fail(voiceError)
        throw voiceError
      }

      mimeType = pickSupportedMimeType(options.mimeTypes)
      chunks = []
      discardOnStop = false
      pausedTotal = 0

      try {
        recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      } catch (error) {
        const voiceError = toVoiceError(error, 'MIC_UNSUPPORTED')
        fail(voiceError)
        throw voiceError
      }

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size === 0) return
        chunks.push(event.data)
        options.onChunk?.(event.data)
      }
      recorder.onerror = () => {
        fail(new VoiceError('MIC_INTERRUPTED', 'The audio recorder reported an error.'))
      }
      recorder.onstop = () => {
        const recording: AudioRecording = {
          blob: new Blob(chunks, { type: recorder?.mimeType || mimeType || 'audio/webm' }),
          mimeType: recorder?.mimeType || mimeType || 'audio/webm',
          durationMs: Math.round(elapsedMs()),
        }
        const waiter = stopWaiter
        stopWaiter = null
        const discard = discardOnStop
        chunks = []
        cleanup()
        setState('stopped')
        if (!discard) waiter?.(recording)
        else waiter?.({ ...recording, blob: new Blob([], { type: recording.mimeType }), durationMs: 0 })
      }

      // Device unplugged / permission revoked / another app took the mic.
      stream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          if (state === 'recording' || state === 'paused') {
            fail(new VoiceError('MIC_INTERRUPTED', 'The microphone stream ended unexpectedly.'))
          }
        }
      })

      startedAt = performance.now()
      recorder.start(options.timesliceMs)
      setState('recording')
      startLevelMeter()
      maxTimer = setTimeout(() => void autoStop('max_duration'), maxDurationMs)
    },

    pause() {
      if (state !== 'recording' || !recorder) return
      recorder.pause()
      pausedAt = performance.now()
      setState('paused')
    },

    resume() {
      if (state !== 'paused' || !recorder) return
      recorder.resume()
      pausedTotal += performance.now() - pausedAt
      setState('recording')
    },

    stop() {
      return new Promise<AudioRecording>((resolve, reject) => {
        if (!recorder || (state !== 'recording' && state !== 'paused')) {
          reject(new VoiceError('ABORTED', 'Nothing is being recorded.', { retryable: false }))
          return
        }
        stopWaiter = resolve
        try {
          recorder.stop()
        } catch (error) {
          stopWaiter = null
          reject(toVoiceError(error))
        }
      })
    },

    cancel() {
      if (recorder && (state === 'recording' || state === 'paused')) {
        discardOnStop = true
        stopWaiter = () => undefined
        try {
          recorder.stop()
        } catch {
          cleanup()
          setState('idle')
        }
        return
      }
      cleanup()
      chunks = []
      setState('idle')
    },

    getState() {
      return state
    },

    dispose() {
      api.cancel()
      cleanup()
      chunks = []
    },
  }

  return api
}
