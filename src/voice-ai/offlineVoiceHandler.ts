import type { OfflineQueuePort } from './conversationHandler.ts'
import type { ConfirmedVoiceTransaction, TransactionSubmitter } from './transactionSchema.ts'
import { VoiceError, toVoiceError, withRetry } from './voiceErrorHandler.ts'

/**
 * Offline scope for voice (roadmap Unit 13.4).
 *
 * What works offline:
 *  - Entries the shopkeeper ALREADY confirmed can be queued and synced later.
 *    Each carries its idempotency key, so replays can never create duplicates.
 *
 * What does NOT work offline (be explicit in the UI):
 *  - Speech recognition (browser and Sarvam both need internet), AI extraction, and queries.
 *    `canRecognizeOffline()` is false by design - there is no offline AI model in the MVP.
 *  - Unconfirmed drafts are never queued ("do not save unconfirmed transactions").
 *
 * Persistence is opt-in: pass a `storage` (e.g. localStorage) only on devices the shop owner
 * controls. Transcripts are redacted from the stored copy by default.
 */

export interface OfflineQueueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface QueuedTransaction {
  payload: ConfirmedVoiceTransaction
  queuedAt: string
  attempts: number
  lastError: string | null
}

export interface FlushResult {
  sent: number
  /** Permanently rejected by the backend - removed from the queue, surfaced to the user. */
  rejected: Array<{ entry: QueuedTransaction; reason: string }>
  remaining: number
}

export interface OfflineVoiceHandlerOptions {
  storage?: OfflineQueueStorage
  storageKey?: string
  maxQueueSize?: number
  /** Keep the transcript in the persisted copy (default false). */
  persistTranscripts?: boolean
  isOnline?: () => boolean
  submitter?: TransactionSubmitter
  /** Flush automatically when the browser goes back online (default true if a submitter is given). */
  autoFlush?: boolean
  onQueueChange?: (pending: readonly QueuedTransaction[]) => void
  onFlushResult?: (result: FlushResult) => void
}

export interface OfflineVoiceHandler extends OfflineQueuePort {
  /** Always false: speech recognition and AI extraction need the network. */
  canRecognizeOffline(): boolean
  getPending(): readonly QueuedTransaction[]
  discard(idempotencyKey: string): boolean
  flush(submitter?: TransactionSubmitter): Promise<FlushResult>
  dispose(): void
}

const DEFAULT_KEY = 'vyaparvoice.offline-confirmed-entries.v1'

function isQueuedTransaction(value: unknown): value is QueuedTransaction {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Partial<QueuedTransaction>
  const payload = entry.payload as Partial<ConfirmedVoiceTransaction> | undefined
  return (
    typeof entry.queuedAt === 'string' &&
    typeof entry.attempts === 'number' &&
    typeof payload === 'object' &&
    payload !== null &&
    typeof payload.idempotency_key === 'string' &&
    typeof payload.amount === 'number' &&
    payload.entry_method === 'voice'
  )
}

export function createOfflineVoiceHandler(options: OfflineVoiceHandlerOptions = {}): OfflineVoiceHandler {
  const storageKey = options.storageKey ?? DEFAULT_KEY
  const maxQueueSize = options.maxQueueSize ?? 50
  const isOnline =
    options.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))

  let queue: QueuedTransaction[] = load()
  let flushing: Promise<FlushResult> | null = null
  const win = (globalThis as { addEventListener?: typeof addEventListener; removeEventListener?: typeof removeEventListener })

  function load(): QueuedTransaction[] {
    if (!options.storage) return []
    try {
      const raw = options.storage.getItem(storageKey)
      if (!raw) return []
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter(isQueuedTransaction) : []
    } catch {
      return []
    }
  }

  function persist() {
    options.onQueueChange?.(queue)
    if (!options.storage) return
    try {
      if (queue.length === 0) {
        options.storage.removeItem(storageKey)
        return
      }
      const stored = options.persistTranscripts
        ? queue
        : queue.map((entry) => ({ ...entry, payload: { ...entry.payload, transcript: '' } }))
      options.storage.setItem(storageKey, JSON.stringify(stored))
    } catch {
      // Storage full / blocked: the in-memory queue still works for this session.
    }
  }

  async function runFlush(submitter: TransactionSubmitter): Promise<FlushResult> {
    let sent = 0
    const rejected: FlushResult['rejected'] = []

    // Strictly in order so a customer's ledger replays chronologically.
    while (queue.length > 0 && isOnline()) {
      const entry = queue[0]
      try {
        await withRetry(() => submitter.submitConfirmedTransaction(entry.payload), { retries: 1 })
        queue = queue.slice(1)
        sent += 1
        persist()
      } catch (error) {
        const voiceError = toVoiceError(error)
        entry.attempts += 1
        entry.lastError = voiceError.message
        if (voiceError.retryable || voiceError.code === 'BACKEND_AUTH') {
          persist()
          break // try again later, keep order
        }
        queue = queue.slice(1)
        rejected.push({ entry, reason: voiceError.message })
        persist()
      }
    }

    const result: FlushResult = { sent, rejected, remaining: queue.length }
    options.onFlushResult?.(result)
    return result
  }

  const onOnline = () => {
    if (options.submitter && queue.length > 0) void api.flush()
  }
  if (options.submitter && (options.autoFlush ?? true)) {
    win.addEventListener?.('online', onOnline)
  }

  const api: OfflineVoiceHandler = {
    isOnline,

    canRecognizeOffline: () => false,

    enqueue(payload) {
      if (queue.some((entry) => entry.payload.idempotency_key === payload.idempotency_key)) return
      if (queue.length >= maxQueueSize) {
        throw new VoiceError(
          'OFFLINE',
          'The offline queue is full. Reconnect to sync before adding more entries.',
          { retryable: false },
        )
      }
      queue = [
        ...queue,
        { payload, queuedAt: new Date().toISOString(), attempts: 0, lastError: null },
      ]
      persist()
    },

    getPending: () => queue,

    discard(idempotencyKey) {
      const before = queue.length
      queue = queue.filter((entry) => entry.payload.idempotency_key !== idempotencyKey)
      if (queue.length !== before) persist()
      return queue.length !== before
    },

    flush(submitter) {
      const target = submitter ?? options.submitter
      if (!target) {
        return Promise.reject(new VoiceError('UNKNOWN', 'No transaction submitter configured.', { retryable: false }))
      }
      if (flushing) return flushing
      flushing = runFlush(target).finally(() => {
        flushing = null
      })
      return flushing
    },

    dispose() {
      win.removeEventListener?.('online', onOnline)
    },
  }

  return api
}
