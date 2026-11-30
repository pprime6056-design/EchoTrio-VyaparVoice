import { toMatchKey } from './noiseHandler.ts'
import type { TransactionIntent, VoiceExtraction } from './transactionSchema.ts'

/**
 * Two kinds of duplicate protection:
 *  1. Ledger duplicates - a freshly drafted entry that looks like one saved moments ago
 *     (shopkeeper repeats themselves, or business-listening mode hears the same sentence twice).
 *     The user is warned and must explicitly confirm.
 *  2. Utterance duplicates - the same transcript arriving twice within a few seconds
 *     (STT restarts, echo of the app's own spoken reply).
 *
 * Network-retry duplicates are handled separately by idempotency keys.
 */

/** A saved entry as the AI layer sees it (supplied by the frontend/backend adapter). */
export interface RecentVoiceEntry {
  id: string
  intent: TransactionIntent
  customer_id: string | null
  customer_name: string | null
  /** INR rupees. */
  amount: number
  description: string | null
  /** ISO timestamp. */
  createdAt: string
  reversedAt?: string | null
}

export interface DuplicateMatch {
  entry: RecentVoiceEntry
  /** 0..1 */
  score: number
  ageMs: number
}

export interface DuplicateOptions {
  now?: Date
  /** Entries older than this are not considered duplicates (default 10 minutes). */
  windowMs?: number
  /** Minimum score to report (default 0.8). */
  threshold?: number
}

function sameCustomer(draft: VoiceExtraction, entry: RecentVoiceEntry): boolean {
  if (draft.customer_id && entry.customer_id) return draft.customer_id === entry.customer_id
  if (draft.customer_name && entry.customer_name) {
    return toMatchKey(draft.customer_name) === toMatchKey(entry.customer_name)
  }
  return false
}

export function findDuplicateCandidates(
  draft: VoiceExtraction,
  recent: readonly RecentVoiceEntry[],
  options: DuplicateOptions = {},
): DuplicateMatch[] {
  if (draft.amount === null) return []
  const nowMs = (options.now ?? new Date()).getTime()
  const windowMs = options.windowMs ?? 10 * 60 * 1000
  const threshold = options.threshold ?? 0.8
  const needsCustomer = draft.intent === 'CREDIT' || draft.intent === 'PAYMENT'

  const matches: DuplicateMatch[] = []
  for (const entry of recent) {
    if (entry.reversedAt) continue
    const ageMs = nowMs - new Date(entry.createdAt).getTime()
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > windowMs) continue

    let score = 0
    if (entry.intent === draft.intent) score += 0.4
    if (Math.abs(entry.amount - draft.amount) < 0.005) score += 0.4
    if (needsCustomer) {
      if (sameCustomer(draft, entry)) score += 0.2
    } else if (
      draft.description &&
      entry.description &&
      toMatchKey(draft.description) === toMatchKey(entry.description)
    ) {
      score += 0.2
    } else if (!draft.description && !entry.description) {
      score += 0.1
    }

    if (score >= threshold) {
      matches.push({ entry, score: Math.round(score * 100) / 100, ageMs })
    }
  }

  return matches.sort((a, b) => b.score - a.score || a.ageMs - b.ageMs)
}

// ---------------------------------------------------------------------------
// Repeated utterances
// ---------------------------------------------------------------------------

function tokenSet(text: string): Set<string> {
  return new Set(toMatchKey(text).split(' ').filter(Boolean))
}

/** Jaccard similarity of word sets (0..1). */
export function utteranceSimilarity(a: string, b: string): number {
  const setA = tokenSet(a)
  const setB = tokenSet(b)
  if (setA.size === 0 || setB.size === 0) return 0
  let intersection = 0
  for (const token of setA) if (setB.has(token)) intersection += 1
  return intersection / (setA.size + setB.size - intersection)
}

export interface UtteranceDeduper {
  /** Returns true if this utterance repeats a recent one (and does not record it again). */
  isRepeat(text: string, nowMs?: number): boolean
  reset(): void
}

export function createUtteranceDeduper(
  options: { windowMs?: number; similarity?: number } = {},
): UtteranceDeduper {
  const windowMs = options.windowMs ?? 8000
  const similarity = options.similarity ?? 0.9
  let seen: Array<{ text: string; at: number }> = []

  return {
    isRepeat(text, nowMs = Date.now()) {
      seen = seen.filter((entry) => nowMs - entry.at <= windowMs)
      const repeated = seen.some((entry) => utteranceSimilarity(entry.text, text) >= similarity)
      if (!repeated) seen.push({ text, at: nowMs })
      return repeated
    },
    reset() {
      seen = []
    },
  }
}
