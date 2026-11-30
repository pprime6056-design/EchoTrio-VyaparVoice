import type { VoiceLanguageId } from '../types/index.ts'
import {
  nameSimilarity,
  resolveCustomer,
  type KnownCustomer,
} from './confidenceHandler.ts'
import type { RecentVoiceEntry } from './duplicateDetector.ts'
import { detectIntent } from './intentDetection.ts'
import { cleanTranscriptForParsing, toMatchKey } from './noiseHandler.ts'
import {
  extractAmount,
  extractCustomerName,
  extractDueDate,
} from './transactionExtractor.ts'
import {
  isTransactionIntent,
  type ExtractionField,
  type VoiceExtraction,
} from './transactionSchema.ts'

/**
 * Field-level corrections ("Nahi, 600 tha", "customer Suresh hai", "payment hai") applied to a
 * pending draft, and resolution of "undo last entry" against recent saved entries.
 * A corrected draft is ALWAYS re-confirmed by the caller before anything is saved.
 */

export interface CorrectionContext {
  language: VoiceLanguageId
  customers?: readonly KnownCustomer[]
  now?: Date
}

export interface CorrectionResult {
  understood: boolean
  updated: VoiceExtraction
  changedFields: ExtractionField[]
}

const LEADING_NOISE = new Set([
  'nahi', 'nahin', 'no', 'nope', 'not', 'actually', 'sorry', 'galat', 'wrong', 'haan', 'yes',
  'but', 'par', 'magar', 'matlab', 'it', 'was', 'is', 'should', 'be', 'make', 'change', 'to',
  'i', 'meant', 'wo', 'woh', 'ye', 'yeh',
  'नहीं', 'नही', 'गलत', 'हाँ', 'पर', 'मगर', 'ಅಲ್ಲ', 'ಇಲ್ಲ', 'ಹೌದು',
])

function stripLeadingNoise(text: string): string {
  const tokens = text.split(' ').filter(Boolean)
  while (tokens.length > 0) {
    const head = tokens[0].toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '')
    if (!LEADING_NOISE.has(head)) break
    tokens.shift()
  }
  return tokens.join(' ')
}

export function applyCorrection(
  draft: VoiceExtraction,
  utterance: string,
  context: CorrectionContext,
): CorrectionResult {
  const remainder = stripLeadingNoise(cleanTranscriptForParsing(utterance))
  const changed: ExtractionField[] = []
  const updated: VoiceExtraction = { ...draft, warnings: [...draft.warnings] }

  if (!remainder) {
    return { understood: false, updated: draft, changedFields: [] }
  }

  // Intent switch: "payment hai", "udhaar likho"
  const intentResult = detectIntent(remainder)
  if (
    isTransactionIntent(intentResult.intent) &&
    intentResult.scores[intentResult.intent] >= 2 &&
    intentResult.intent !== draft.intent
  ) {
    updated.intent = intentResult.intent
    changed.push('intent')
  }

  // Due date first so its digits are not read as an amount.
  let amountText = remainder
  const allowsDueDate =
    updated.intent === 'CREDIT' || updated.intent === 'REMINDER' || draft.due_date !== null
  if (allowsDueDate) {
    const due = extractDueDate(remainder, {
      now: context.now,
      allowToday: updated.intent === 'REMINDER',
    })
    if (due) {
      if (due.date !== draft.due_date) {
        updated.due_date = due.date
        changed.push('due_date')
      }
      amountText = remainder.replace(due.matched, ' ').replace(/\s+/g, ' ').trim()
    }
  }

  // Amount
  if (isTransactionIntent(updated.intent)) {
    const selection = extractAmount(amountText)
    if (selection.amount !== null && selection.amount !== draft.amount) {
      updated.amount = selection.amount
      updated.quantity = selection.quantity
      updated.unit_price = selection.unitPrice
      updated.warnings = updated.warnings.filter((warning) => warning !== 'ambiguous_amount')
      changed.push('amount')
    }
  }

  // Customer: "Suresh ko 600", "customer Suresh hai", or a bare "Suresh"
  const key = toMatchKey(remainder)
  const explicitLabel = /\b(?:customer|party|name)\s+(.+)$/u.exec(key)
  let extractedName: { name: string | null }
  if (explicitLabel) {
    const labelled = explicitLabel[1].replace(/\s+(?:hai|hain|he|is)$/u, '')
    extractedName = extractCustomerName(`${labelled} ko`)
  } else if (/\d/.test(remainder) || detectIntent(remainder).intent !== 'UNKNOWN') {
    extractedName = extractCustomerName(remainder)
  } else {
    extractedName = extractCustomerName(`${remainder} ko`)
  }

  if (extractedName.name && updated.intent !== 'EXPENSE') {
    const resolution = resolveCustomer(extractedName.name, context.customers)
    const resolvedName =
      resolution.customer && (resolution.status === 'exact' || resolution.status === 'fuzzy')
        ? resolution.customer.name
        : extractedName.name
    const resolvedId =
      resolution.customer && (resolution.status === 'exact' || resolution.status === 'fuzzy')
        ? resolution.customer.id
        : null

    if (resolvedName !== draft.customer_name || resolvedId !== draft.customer_id) {
      updated.customer_name = resolvedName
      updated.customer_id = resolvedId
      updated.candidate_customers = resolution.candidates
      changed.push('customer_name')
    }
  }

  if (changed.length === 0) {
    return { understood: false, updated: draft, changedFields: [] }
  }

  // The user stated the fix explicitly, so the corrected fields are as certain as speech gets.
  updated.confidence = Math.max(draft.confidence, 0.85)
  updated.transcript = `${draft.transcript} | ${utterance.trim()}`
  return { understood: true, updated, changedFields: changed }
}

// ---------------------------------------------------------------------------
// Undo
// ---------------------------------------------------------------------------

export type UndoResolution =
  | { status: 'found'; target: RecentVoiceEntry }
  | { status: 'ambiguous'; candidates: RecentVoiceEntry[] }
  | { status: 'none' }

const LAST_RE = /\b(?:last|latest|recent|previous|pichli|pichla|aakhri|akhri)\b|पिछली|आखिरी|ಕೊನೆಯ/u

function mentionsCustomer(utteranceTokens: readonly string[], entry: RecentVoiceEntry): boolean {
  if (!entry.customer_name) return false
  const nameTokens = toMatchKey(entry.customer_name).split(' ').filter(Boolean)
  return utteranceTokens.some((token) =>
    token.length >= 3 && nameTokens.some((nameToken) => nameSimilarity(token, nameToken) >= 0.85),
  )
}

export function resolveUndoTarget(
  entries: readonly RecentVoiceEntry[],
  utterance: string,
): UndoResolution {
  const active = entries
    .filter((entry) => !entry.reversedAt)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  if (active.length === 0) return { status: 'none' }

  const cleaned = cleanTranscriptForParsing(utterance)
  const tokens = toMatchKey(cleaned).split(' ').filter(Boolean)
  const wantsLast = LAST_RE.test(toMatchKey(cleaned))

  let filtered = active
  let filteredBy = false

  const byCustomer = active.filter((entry) => mentionsCustomer(tokens, entry))
  if (byCustomer.length > 0) {
    filtered = byCustomer
    filteredBy = true
  }

  const amount = extractAmount(cleaned).amount
  if (amount !== null) {
    const byAmount = filtered.filter((entry) => Math.abs(entry.amount - amount) < 0.005)
    filtered = byAmount
    filteredBy = true
  }

  if (filtered.length === 0) return { status: 'none' }
  if (filtered.length === 1) return { status: 'found', target: filtered[0] }
  if (wantsLast || !filteredBy) return { status: 'found', target: filtered[0] }
  return { status: 'ambiguous', candidates: filtered.slice(0, 3) }
}
