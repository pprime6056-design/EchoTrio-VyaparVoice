import type { VoiceLanguageId } from '../types/index.ts'
import {
  applyEvaluation,
  evaluateExtraction,
  type ExtractionEvaluation,
  type KnownCustomer,
} from './confidenceHandler.ts'
import {
  classifyConfirmationReply,
  createReplyTimeout,
  type ReplyTimeout,
} from './confirmationHandler.ts'
import { applyCorrection, resolveUndoTarget } from './correctionHandler.ts'
import {
  findDuplicateCandidates,
  type DuplicateMatch,
  type RecentVoiceEntry,
} from './duplicateDetector.ts'
import { detectIntent } from './intentDetection.ts'
import { detectLanguage } from './languageDetection.ts'
import { assessTranscriptNoise, cleanTranscriptForParsing, normalizeTranscript } from './noiseHandler.ts'
import { extractTransaction } from './transactionExtractor.ts'
import {
  buildConfirmedTransaction,
  generateIdempotencyKey,
  isTransactionIntent,
  type ConfirmedVoiceTransaction,
  type SubmitTransactionResult,
  type VoiceExtraction,
} from './transactionSchema.ts'
import {
  describeVoiceError,
  withRetry,
  type RetryOptions,
  type VoiceErrorDescription,
} from './voiceErrorHandler.ts'
import { answerVoiceQuery, type VoiceQueryAnswer, type VoiceQueryPort } from './voiceQueries.ts'
import {
  buildClarificationPrompt,
  buildConfirmationPrompt,
  cancelledMessage,
  correctionNotUnderstoodMessage,
  nothingToCorrectMessage,
  nothingToUndoMessage,
  notUnderstoodMessage,
  reminderSavedMessage,
  reminderUnavailableMessage,
  savedMessage,
  savedOfflineMessage,
  timeoutDroppedMessage,
  timeoutRepeatMessage,
  undoAmbiguousPrompt,
  undoConfirmPrompt,
  undoDoneMessage,
} from './voiceResponse.ts'

/**
 * UI-agnostic conversation controller for the Voice Counter and Business Listening Mode.
 *
 *   utterance -> intent -> extraction -> evaluation -> [clarify]* -> confirm -> backend
 *
 * Guarantees (roadmap Phases 7, 8, 12):
 *  - Nothing reaches the backend before an explicit "yes".
 *  - No reply (timeout) or "no" means nothing is saved.
 *  - Corrections re-confirm; retries reuse the same idempotency key.
 *  - The AI layer never writes to the database - it only calls `VoiceBackendPort`,
 *    which validates and persists.
 */

export interface VoiceBackendPort extends VoiceQueryPort {
  submitTransaction(payload: ConfirmedVoiceTransaction): Promise<SubmitTransactionResult>
  /** Reverse (not delete) a saved entry. Optional until Dinesh ships the reversal RPC. */
  reverseTransaction?(payload: { transactionId: string; idempotencyKey: string }): Promise<void>
  createReminder?(payload: {
    customer_id: string | null
    customer_name: string | null
    due_date: string
    idempotencyKey: string
  }): Promise<void>
}

export interface OfflineQueuePort {
  isOnline(): boolean
  enqueue(payload: ConfirmedVoiceTransaction): void
}

export interface ConversationDeps {
  backend: VoiceBackendPort
  getCustomers?: () => readonly KnownCustomer[]
  getRecentEntries?: () => readonly RecentVoiceEntry[]
  offlineQueue?: OfflineQueuePort
  /** Reply language (Settings). When omitted, the detected language of each utterance is used. */
  language?: VoiceLanguageId
  now?: () => Date
  /** Receives turns produced by timers (repeat prompt / timed out). */
  onAsyncTurn?: (turn: ConversationTurn) => void
  replyTimeoutMs?: number
  highValueThresholdInr?: number
  retry?: RetryOptions
  /** Stop asking after this many failed clarification replies (default 3). */
  maxClarifyAttempts?: number
}

export type ConversationState =
  | 'idle'
  | 'awaiting_clarification'
  | 'awaiting_confirmation'
  | 'awaiting_undo_confirmation'
  | 'submitting'

export type TurnKind =
  | 'ignored'
  | 'info'
  | 'clarification'
  | 'confirmation'
  | 'undo_confirmation'
  | 'saved'
  | 'saved_offline'
  | 'undone'
  | 'reminder_saved'
  | 'cancelled'
  | 'query'
  | 'error'
  | 'timeout_repeat'
  | 'timed_out'

export interface ConversationTurn {
  kind: TurnKind
  state: ConversationState
  /** Text to speak AND show. Null for silently ignored speech. */
  spoken: string | null
  language: VoiceLanguageId
  extraction: VoiceExtraction | null
  evaluation: ExtractionEvaluation | null
  duplicates: DuplicateMatch[]
  queryAnswer: VoiceQueryAnswer | null
  result: SubmitTransactionResult | null
  error: VoiceErrorDescription | null
}

export interface UtteranceMeta {
  /** Language reported by the STT provider, if any. */
  language?: VoiceLanguageId
  /** Passive (business listening) mode: unrecognized speech is ignored silently. */
  passive?: boolean
}

interface PendingTransaction {
  type: 'transaction'
  extraction: VoiceExtraction
  evaluation: ExtractionEvaluation
  duplicates: DuplicateMatch[]
  submitKey: string | null
  lastPrompt: string
  clarifyAttempts: number
}

interface PendingUndo {
  type: 'undo'
  target: RecentVoiceEntry
  submitKey: string
  lastPrompt: string
}

type Pending = PendingTransaction | PendingUndo

export interface VoiceConversation {
  handleUtterance(transcript: string, meta?: UtteranceMeta): Promise<ConversationTurn>
  getState(): ConversationState
  /** Current draft awaiting clarification/confirmation (for the preview card). */
  getPendingExtraction(): VoiceExtraction | null
  /** Drops any pending draft without saving. */
  cancelPending(): ConversationTurn
  dispose(): void
}

const NEW_COMMAND_INTENTS = new Set(['QUERY', 'UNDO', 'REMINDER'])

export function createVoiceConversation(deps: ConversationDeps): VoiceConversation {
  const now = deps.now ?? (() => new Date())
  const maxClarifyAttempts = deps.maxClarifyAttempts ?? 3

  let state: ConversationState = 'idle'
  let pending: Pending | null = null
  let lastLanguage: VoiceLanguageId = deps.language ?? 'hinglish'
  const savedThisSession: RecentVoiceEntry[] = []

  const timer: ReplyTimeout = createReplyTimeout({
    timeoutMs: deps.replyTimeoutMs,
    onRepeat: () => {
      if (!pending) return
      emit(
        makeTurn('timeout_repeat', {
          spoken: `${timeoutRepeatMessage(lastLanguage)} ${pending.lastPrompt}`,
          extraction: pending.type === 'transaction' ? pending.extraction : null,
        }),
      )
    },
    onExpire: () => {
      // Silence is never consent: the draft is dropped, nothing is saved.
      pending = null
      state = 'idle'
      emit(makeTurn('timed_out', { spoken: timeoutDroppedMessage(lastLanguage) }))
    },
  })

  function emit(turn: ConversationTurn) {
    deps.onAsyncTurn?.(turn)
  }

  function makeTurn(kind: TurnKind, partial: Partial<ConversationTurn> = {}): ConversationTurn {
    return {
      kind,
      state,
      spoken: null,
      language: lastLanguage,
      extraction: null,
      evaluation: null,
      duplicates: [],
      queryAnswer: null,
      result: null,
      error: null,
      ...partial,
    }
  }

  function setPending(next: Pending | null, nextState: ConversationState) {
    pending = next
    state = nextState
    if (next) {
      timer.reset()
      timer.start()
    } else {
      timer.reset()
    }
  }

  function recentEntries(): readonly RecentVoiceEntry[] {
    const external = deps.getRecentEntries?.() ?? []
    const ids = new Set(external.map((entry) => entry.id))
    return [...external, ...savedThisSession.filter((entry) => !ids.has(entry.id))]
  }

  function customers(): readonly KnownCustomer[] | undefined {
    return deps.getCustomers?.()
  }

  // -------------------------------------------------------------------------
  // New command
  // -------------------------------------------------------------------------

  async function handleNewCommand(
    text: string,
    language: VoiceLanguageId,
    meta: UtteranceMeta,
  ): Promise<ConversationTurn> {
    const cleaned = cleanTranscriptForParsing(text)
    const intent = detectIntent(cleaned).intent

    switch (intent) {
      case 'UNKNOWN':
        return meta.passive
          ? makeTurn('ignored')
          : makeTurn('info', { spoken: notUnderstoodMessage(language) })

      case 'QUERY': {
        const answer = await answerVoiceQuery(text, {
          port: deps.backend,
          customers: customers(),
          language,
        })
        return makeTurn('query', { spoken: answer.spoken, queryAnswer: answer })
      }

      case 'UNDO': {
        const resolution = resolveUndoTarget(recentEntries(), text)
        if (resolution.status === 'none') {
          return makeTurn('info', { spoken: nothingToUndoMessage(language) })
        }
        if (resolution.status === 'ambiguous') {
          return makeTurn('info', { spoken: undoAmbiguousPrompt(language) })
        }
        const prompt = undoConfirmPrompt(resolution.target, language)
        setPending(
          {
            type: 'undo',
            target: resolution.target,
            submitKey: generateIdempotencyKey(),
            lastPrompt: prompt,
          },
          'awaiting_undo_confirmation',
        )
        return makeTurn('undo_confirmation', { spoken: prompt })
      }

      case 'CORRECTION':
        return makeTurn('info', { spoken: nothingToCorrectMessage(language) })

      default: {
        const extraction = extractTransaction(text, {
          now: now(),
          customers: customers(),
        })
        return beginDraft(extraction, language, meta)
      }
    }
  }

  function beginDraft(
    extraction: VoiceExtraction,
    language: VoiceLanguageId,
    meta: UtteranceMeta,
    clarifyAttempts = 0,
  ): ConversationTurn {
    const evaluation = evaluateExtraction(extraction, {
      language,
      customersChecked: customers() !== undefined,
      highValueThresholdInr: deps.highValueThresholdInr,
    })
    const annotated = applyEvaluation(extraction, evaluation)

    if (evaluation.decision === 'reject') {
      return meta.passive
        ? makeTurn('ignored', { extraction: annotated, evaluation })
        : makeTurn('info', {
            spoken: notUnderstoodMessage(language),
            extraction: annotated,
            evaluation,
          })
    }

    if (evaluation.decision === 'clarify') {
      const prompt = evaluation.clarificationPrompt ?? buildClarificationPrompt('low_confidence', language)
      setPending(
        {
          type: 'transaction',
          extraction: annotated,
          evaluation,
          duplicates: [],
          submitKey: null,
          lastPrompt: prompt,
          clarifyAttempts,
        },
        'awaiting_clarification',
      )
      return makeTurn('clarification', { spoken: prompt, extraction: annotated, evaluation })
    }

    const duplicates = isTransactionIntent(annotated.intent)
      ? findDuplicateCandidates(annotated, recentEntries(), { now: now() })
      : []
    const prompt = buildConfirmationPrompt(annotated, language, {
      explicit: evaluation.requiresExplicitConfirmation || duplicates.length > 0,
      duplicateWarning: duplicates.length > 0,
    })
    setPending(
      {
        type: 'transaction',
        extraction: annotated,
        evaluation,
        duplicates,
        submitKey: null,
        lastPrompt: prompt,
        clarifyAttempts: 0,
      },
      'awaiting_confirmation',
    )
    return makeTurn('confirmation', {
      spoken: prompt,
      extraction: annotated,
      evaluation,
      duplicates,
    })
  }

  // -------------------------------------------------------------------------
  // Clarification replies
  // -------------------------------------------------------------------------

  async function handleClarificationReply(
    current: PendingTransaction,
    text: string,
    language: VoiceLanguageId,
    meta: UtteranceMeta,
  ): Promise<ConversationTurn> {
    const reply = classifyConfirmationReply(text)
    if (reply.kind === 'CANCEL') {
      setPending(null, 'idle')
      return makeTurn('cancelled', { spoken: cancelledMessage(language) })
    }

    const detected = detectIntent(cleanTranscriptForParsing(text))
    const strong = detected.confidence >= 0.7
    const isNewCommand =
      current.evaluation.expectedField === null ||
      (strong &&
        (NEW_COMMAND_INTENTS.has(detected.intent) ||
          (isTransactionIntent(detected.intent) && detected.intent !== current.extraction.intent)))

    if (isNewCommand) {
      setPending(null, 'idle')
      return handleNewCommand(text, language, meta)
    }

    const result = applyCorrection(current.extraction, text, {
      language,
      customers: customers(),
      now: now(),
    })

    if (!result.understood) {
      const attempts = current.clarifyAttempts + 1
      if (attempts >= maxClarifyAttempts) {
        setPending(null, 'idle')
        return makeTurn('info', { spoken: notUnderstoodMessage(language) })
      }
      setPending({ ...current, clarifyAttempts: attempts }, 'awaiting_clarification')
      return makeTurn('clarification', {
        spoken: current.lastPrompt,
        extraction: current.extraction,
        evaluation: current.evaluation,
      })
    }

    return beginDraft(result.updated, language, meta, 0)
  }

  // -------------------------------------------------------------------------
  // Confirmation replies
  // -------------------------------------------------------------------------

  async function handleConfirmationReply(
    current: PendingTransaction,
    text: string,
    language: VoiceLanguageId,
    meta: UtteranceMeta,
  ): Promise<ConversationTurn> {
    const reply = classifyConfirmationReply(text)

    switch (reply.kind) {
      case 'CONFIRM':
        return submitTransaction(current, language)
      case 'CANCEL':
        setPending(null, 'idle')
        return makeTurn('cancelled', { spoken: cancelledMessage(language) })
      case 'REPEAT':
        setPending(current, 'awaiting_confirmation')
        return makeTurn('confirmation', {
          spoken: current.lastPrompt,
          extraction: current.extraction,
          evaluation: current.evaluation,
          duplicates: current.duplicates,
        })
      default:
        break
    }

    if (reply.kind === 'UNKNOWN') {
      const detected = detectIntent(cleanTranscriptForParsing(text))
      const startsNew =
        detected.confidence >= 0.7 &&
        (NEW_COMMAND_INTENTS.has(detected.intent) ||
          (isTransactionIntent(detected.intent) &&
            extractTransaction(text, { now: now() }).amount !== null))
      if (startsNew) {
        setPending(null, 'idle')
        return handleNewCommand(text, language, meta)
      }
    }

    const correction = applyCorrection(current.extraction, text, {
      language,
      customers: customers(),
      now: now(),
    })
    if (correction.understood) {
      return beginDraft(correction.updated, language, meta, 0)
    }

    setPending(current, 'awaiting_confirmation')
    return makeTurn('confirmation', {
      spoken:
        reply.kind === 'CORRECT'
          ? `${correctionNotUnderstoodMessage(language)} ${current.lastPrompt}`
          : `${notUnderstoodMessage(language)} ${current.lastPrompt}`,
      extraction: current.extraction,
      evaluation: current.evaluation,
      duplicates: current.duplicates,
    })
  }

  async function handleUndoReply(
    current: PendingUndo,
    text: string,
    language: VoiceLanguageId,
  ): Promise<ConversationTurn> {
    const reply = classifyConfirmationReply(text)
    if (reply.kind === 'CONFIRM') return reverseEntry(current, language)
    if (reply.kind === 'CANCEL') {
      setPending(null, 'idle')
      return makeTurn('cancelled', { spoken: cancelledMessage(language) })
    }
    setPending(current, 'awaiting_undo_confirmation')
    return makeTurn('undo_confirmation', {
      spoken: reply.kind === 'REPEAT' ? current.lastPrompt : `${notUnderstoodMessage(language)} ${current.lastPrompt}`,
    })
  }

  // -------------------------------------------------------------------------
  // Backend handoff
  // -------------------------------------------------------------------------

  async function submitTransaction(
    current: PendingTransaction,
    language: VoiceLanguageId,
  ): Promise<ConversationTurn> {
    timer.cancel()
    const { extraction } = current

    if (extraction.intent === 'REMINDER') {
      return createReminderEntry(current, language)
    }

    const submitKey = current.submitKey ?? generateIdempotencyKey()
    let payload: ConfirmedVoiceTransaction
    try {
      payload = buildConfirmedTransaction(extraction, { idempotencyKey: submitKey, now: now() })
    } catch (error) {
      setPending({ ...current, submitKey: null }, 'awaiting_confirmation')
      return makeTurn('error', {
        spoken: notUnderstoodMessage(language),
        extraction,
        error: describeVoiceError(error, language),
      })
    }

    if (deps.offlineQueue && !deps.offlineQueue.isOnline()) {
      const queued = tryEnqueue(payload, language, extraction, current, submitKey)
      if (queued) return queued
    }

    state = 'submitting'
    try {
      const result = await withRetry(() => deps.backend.submitTransaction(payload), deps.retry)
      recordSaved(payload, result)
      setPending(null, 'idle')
      return makeTurn('saved', {
        spoken: savedMessage(extraction, language, result.customerBalance),
        extraction,
        result,
      })
    } catch (error) {
      const description = describeVoiceError(error, language)

      if (
        deps.offlineQueue &&
        (description.code === 'OFFLINE' ||
          description.code === 'STT_NETWORK' ||
          description.code === 'BACKEND_UNAVAILABLE')
      ) {
        // Same idempotency key: replaying the queue cannot create a duplicate.
        const queued = tryEnqueue(payload, language, extraction, current, submitKey)
        if (queued) return queued
      }

      if (description.retryable) {
        // Keep the confirmed draft and its key so "yes" retries safely.
        setPending({ ...current, submitKey }, 'awaiting_confirmation')
      } else {
        setPending(null, 'idle')
      }
      return makeTurn('error', {
        spoken: description.message,
        extraction,
        error: description,
      })
    }
  }

  /** Queues a CONFIRMED entry offline. Returns an error turn (and keeps the draft) if the queue refuses it. */
  function tryEnqueue(
    payload: ConfirmedVoiceTransaction,
    language: VoiceLanguageId,
    extraction: VoiceExtraction,
    current: PendingTransaction,
    submitKey: string,
  ): ConversationTurn | null {
    try {
      deps.offlineQueue!.enqueue(payload)
      setPending(null, 'idle')
      return makeTurn('saved_offline', { spoken: savedOfflineMessage(language), extraction })
    } catch (error) {
      const description = describeVoiceError(error, language)
      setPending({ ...current, submitKey }, 'awaiting_confirmation')
      return makeTurn('error', { spoken: description.message, extraction, error: description })
    }
  }

  function recordSaved(payload: ConfirmedVoiceTransaction, result: SubmitTransactionResult) {
    savedThisSession.push({
      id: result.transactionId,
      intent: payload.intent,
      customer_id: payload.customer_id,
      customer_name: payload.customer_name,
      amount: payload.amount,
      description: payload.description,
      createdAt: payload.confirmed_at,
    })
    if (savedThisSession.length > 20) savedThisSession.shift()
  }

  async function createReminderEntry(
    current: PendingTransaction,
    language: VoiceLanguageId,
  ): Promise<ConversationTurn> {
    const { extraction } = current
    if (!deps.backend.createReminder || !extraction.due_date) {
      setPending(null, 'idle')
      return makeTurn('info', { spoken: reminderUnavailableMessage(language), extraction })
    }
    state = 'submitting'
    try {
      await withRetry(
        () =>
          deps.backend.createReminder!({
            customer_id: extraction.customer_id,
            customer_name: extraction.customer_name,
            due_date: extraction.due_date!,
            idempotencyKey: current.submitKey ?? generateIdempotencyKey(),
          }),
        deps.retry,
      )
      setPending(null, 'idle')
      return makeTurn('reminder_saved', { spoken: reminderSavedMessage(language), extraction })
    } catch (error) {
      const description = describeVoiceError(error, language)
      setPending(description.retryable ? current : null, description.retryable ? 'awaiting_confirmation' : 'idle')
      return makeTurn('error', { spoken: description.message, extraction, error: description })
    }
  }

  async function reverseEntry(current: PendingUndo, language: VoiceLanguageId): Promise<ConversationTurn> {
    timer.cancel()
    if (!deps.backend.reverseTransaction) {
      setPending(null, 'idle')
      return makeTurn('info', { spoken: nothingToUndoMessage(language) })
    }
    state = 'submitting'
    try {
      await withRetry(
        () =>
          deps.backend.reverseTransaction!({
            transactionId: current.target.id,
            idempotencyKey: current.submitKey,
          }),
        deps.retry,
      )
      const index = savedThisSession.findIndex((entry) => entry.id === current.target.id)
      if (index >= 0) savedThisSession[index] = { ...savedThisSession[index], reversedAt: now().toISOString() }
      setPending(null, 'idle')
      return makeTurn('undone', { spoken: undoDoneMessage(language) })
    } catch (error) {
      const description = describeVoiceError(error, language)
      setPending(description.retryable ? current : null, description.retryable ? 'awaiting_undo_confirmation' : 'idle')
      return makeTurn('error', { spoken: description.message, error: description })
    }
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  return {
    async handleUtterance(transcript, meta = {}) {
      timer.cancel()
      if (state === 'submitting') {
        return makeTurn('ignored')
      }

      const text = normalizeTranscript(transcript)
      if (assessTranscriptNoise(text).isNoise) {
        if (pending) timer.start()
        return makeTurn('ignored')
      }

      const language =
        deps.language ?? meta.language ?? detectLanguage(cleanTranscriptForParsing(text), lastLanguage).language
      lastLanguage = language

      const current = pending
      if (current?.type === 'transaction' && state === 'awaiting_confirmation') {
        return handleConfirmationReply(current, text, language, meta)
      }
      if (current?.type === 'transaction' && state === 'awaiting_clarification') {
        return handleClarificationReply(current, text, language, meta)
      }
      if (current?.type === 'undo' && state === 'awaiting_undo_confirmation') {
        return handleUndoReply(current, text, language)
      }
      return handleNewCommand(text, language, meta)
    },

    getState() {
      return state
    },

    getPendingExtraction() {
      return pending?.type === 'transaction' ? pending.extraction : null
    },

    cancelPending() {
      setPending(null, 'idle')
      return makeTurn('cancelled', { spoken: cancelledMessage(lastLanguage) })
    },

    dispose() {
      timer.cancel()
      pending = null
      state = 'idle'
    },
  }
}

