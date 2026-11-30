import type { VoiceLanguageId } from '../types/index.ts'
import { toMatchKey } from './noiseHandler.ts'
import type {
  CandidateCustomer,
  ExtractionField,
  VoiceExtraction,
  VoiceIntent,
} from './transactionSchema.ts'
import { buildClarificationPrompt } from './voiceResponse.ts'

/**
 * Confidence handling, ambiguity detection and clarification decisions.
 *
 *  - AI confidence (this file) is separate from backend validation: the backend re-validates
 *    everything and may still reject a high-confidence draft.
 *  - Nothing is ever saved silently: even `high` confidence drafts go through confirmation.
 */

export const CONFIDENCE_THRESHOLDS = {
  /** >= high: normal confirmation. */
  high: 0.85,
  /** >= medium and < high: confirm, but read amounts in words and flag as uncertain. */
  medium: 0.6,
} as const

/** Amounts at/above this (INR) always get an explicit, word-by-word confirmation. */
export const HIGH_VALUE_AMOUNT_INR = 50000
/** Amounts above this are treated as probable STT/number mistakes. */
export const IMPLAUSIBLE_AMOUNT_INR = 100000000

// ---------------------------------------------------------------------------
// Phonetic matching across Latin / Devanagari / Kannada
// ---------------------------------------------------------------------------

const DEV_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o',
}
const DEV_MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o',
}
const DEV_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j',
  'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't',
  'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh',
  'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's',
  'ह': 'h', 'ळ': 'l', 'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f',
}

const KAN_VOWELS: Record<string, string> = {
  'ಅ': 'a', 'ಆ': 'aa', 'ಇ': 'i', 'ಈ': 'ee', 'ಉ': 'u', 'ಊ': 'oo', 'ಋ': 'ri',
  'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o', 'ಔ': 'au',
}
const KAN_MATRAS: Record<string, string> = {
  'ಾ': 'aa', 'ಿ': 'i', 'ೀ': 'ee', 'ು': 'u', 'ೂ': 'oo', 'ೃ': 'ri',
  'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', 'ೌ': 'au',
}
const KAN_CONSONANTS: Record<string, string> = {
  'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'n', 'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j',
  'ಝ': 'jh', 'ಞ': 'n', 'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh', 'ಣ': 'n', 'ತ': 't',
  'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n', 'ಪ': 'p', 'ಫ': 'f', 'ಬ': 'b', 'ಭ': 'bh',
  'ಮ': 'm', 'ಯ': 'y', 'ರ': 'r', 'ಲ': 'l', 'ವ': 'v', 'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's',
  'ಹ': 'h', 'ಳ': 'l',
}

const BRAHMIC_RE = /[\u0900-\u097F\u0C80-\u0CFF]/

function transliterateWord(word: string): string {
  let out = ''
  let pendingSchwa = false
  const flush = () => {
    if (pendingSchwa) {
      out += 'a'
      pendingSchwa = false
    }
  }

  for (const ch of word) {
    const consonant = DEV_CONSONANTS[ch] ?? KAN_CONSONANTS[ch]
    const vowel = DEV_VOWELS[ch] ?? KAN_VOWELS[ch]
    const matra = DEV_MATRAS[ch] ?? KAN_MATRAS[ch]

    if (consonant !== undefined) {
      flush()
      out += consonant
      pendingSchwa = true
    } else if (matra !== undefined) {
      pendingSchwa = false
      out += matra
    } else if (ch === '\u094d' || ch === '\u0ccd') {
      // virama: suppress inherent vowel
      pendingSchwa = false
    } else if (vowel !== undefined) {
      flush()
      out += vowel
    } else if (ch === '\u0902' || ch === '\u0c82' || ch === '\u0901') {
      flush()
      out += 'n'
    } else if (ch === '\u093c') {
      // nukta: ignore
    } else if (ch === '\u0903' || ch === '\u0c83') {
      flush()
      out += 'h'
    } else {
      flush()
      out += ch
    }
  }
  // Word-final schwa deletion (Hindi) - keeps "ramesh", "suresh", "anil".
  return out
}

/** Approximate Devanagari/Kannada -> Latin transliteration (for name matching only). */
export function transliterateToLatin(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => (BRAHMIC_RE.test(word) ? transliterateWord(word) : word))
    .join(' ')
}

/**
 * Phonetic key so "रमेश", "ರಮೇಶ್", "Ramesh" and "Rameshh" compare as the same name.
 */
export function phoneticKey(text: string): string {
  const latin = transliterateToLatin(text.normalize('NFC')).toLowerCase()
  return latin
    .replace(/[^a-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/chh/g, 'c')
    .replace(/ch/g, 'c')
    .replace(/sh/g, 's')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/jh/g, 'j')
    .replace(/ph/g, 'f')
    .replace(/aa/g, 'a')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1')
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

/** 0..1 similarity between two names after phonetic normalization. */
export function nameSimilarity(a: string, b: string): number {
  const keyA = phoneticKey(a).replace(/\s/g, '')
  const keyB = phoneticKey(b).replace(/\s/g, '')
  if (!keyA || !keyB) return 0
  const longest = Math.max(keyA.length, keyB.length)
  return 1 - levenshtein(keyA, keyB) / longest
}

// ---------------------------------------------------------------------------
// Customer resolution
// ---------------------------------------------------------------------------

export interface KnownCustomer {
  id: string
  name: string
  /** Extra spellings, e.g. the same name in Devanagari/Kannada. */
  aliases?: readonly string[]
}

export type CustomerResolutionStatus = 'exact' | 'fuzzy' | 'ambiguous' | 'unknown' | 'unchecked'

export interface CustomerResolution {
  status: CustomerResolutionStatus
  customer: KnownCustomer | null
  candidates: CandidateCustomer[]
}

const TOKEN_MATCH_MIN = 0.75
const AMBIGUITY_GAP = 0.08

function nameTokens(name: string): string[] {
  return toMatchKey(name).split(' ').filter(Boolean)
}

interface ScoredCustomer {
  customer: KnownCustomer
  score: number
  minTokenSimilarity: number
  fullMatch: boolean
}

function scoreCustomer(spokenTokens: readonly string[], customer: KnownCustomer): ScoredCustomer {
  let best: ScoredCustomer = { customer, score: 0, minTokenSimilarity: 0, fullMatch: false }

  for (const spelling of [customer.name, ...(customer.aliases ?? [])]) {
    const customerTokens = nameTokens(spelling)
    if (customerTokens.length === 0) continue

    let total = 0
    let minSimilarity = 1
    for (const spoken of spokenTokens) {
      const bestToken = Math.max(...customerTokens.map((token) => nameSimilarity(spoken, token)))
      total += bestToken
      minSimilarity = Math.min(minSimilarity, bestToken)
    }

    const score = minSimilarity >= TOKEN_MATCH_MIN ? total / spokenTokens.length : 0
    const fullMatch =
      score > 0 &&
      customerTokens.length === spokenTokens.length &&
      minSimilarity >= 0.95
    if (score > best.score || (score === best.score && fullMatch && !best.fullMatch)) {
      best = { customer, score, minTokenSimilarity: minSimilarity, fullMatch }
    }
  }
  return best
}

/**
 * Matches a spoken name to the shop's customers. Similar names are never silently chosen:
 * two close matches return `ambiguous` with candidates so the user is asked.
 */
export function resolveCustomer(
  spokenName: string | null,
  customers: readonly KnownCustomer[] | undefined,
): CustomerResolution {
  if (!customers || !spokenName) {
    return { status: 'unchecked', customer: null, candidates: [] }
  }

  const spokenTokens = nameTokens(spokenName)
  if (spokenTokens.length === 0) {
    return { status: 'unknown', customer: null, candidates: [] }
  }

  const scored = customers
    .map((customer) => scoreCustomer(spokenTokens, customer))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return Number(b.fullMatch) - Number(a.fullMatch)
    })

  const candidates: CandidateCustomer[] = scored.slice(0, 3).map((entry) => ({
    id: entry.customer.id,
    name: entry.customer.name,
    score: Math.round(entry.score * 100) / 100,
  }))

  if (scored.length === 0) {
    return { status: 'unknown', customer: null, candidates: [] }
  }

  const top = scored[0]
  const second = scored[1]

  const fullMatches = scored.filter((entry) => entry.fullMatch)
  if (fullMatches.length === 1) {
    return { status: 'exact', customer: fullMatches[0].customer, candidates }
  }
  if (fullMatches.length > 1) {
    return { status: 'ambiguous', customer: null, candidates }
  }

  if (second && top.score - second.score <= AMBIGUITY_GAP) {
    return { status: 'ambiguous', customer: null, candidates }
  }

  return {
    status: top.minTokenSimilarity >= 0.95 ? 'exact' : 'fuzzy',
    customer: top.customer,
    candidates,
  }
}

// ---------------------------------------------------------------------------
// Confidence scoring
// ---------------------------------------------------------------------------

export interface ConfidenceInputs {
  intent: VoiceIntent
  intentConfidence: number
  languageConfidence: number
  amountFound: boolean
  amountExplicit: boolean
  amountAmbiguous: boolean
  customerFound: boolean
  customerResolution: CustomerResolutionStatus
}

const CUSTOMER_REQUIRED: ReadonlySet<VoiceIntent> = new Set(['CREDIT', 'PAYMENT', 'REMINDER'])
const AMOUNT_REQUIRED: ReadonlySet<VoiceIntent> = new Set(['CREDIT', 'PAYMENT', 'SALE', 'EXPENSE'])

export function scoreExtractionConfidence(inputs: ConfidenceInputs): number {
  if (inputs.intent === 'UNKNOWN') return Math.min(0.3, inputs.intentConfidence)

  let score = inputs.intentConfidence
  const needsAmount = AMOUNT_REQUIRED.has(inputs.intent)
  const needsCustomer = CUSTOMER_REQUIRED.has(inputs.intent)

  if (needsAmount) {
    if (inputs.amountFound) score += inputs.amountExplicit ? 0.05 : 0.03
    else score *= 0.7
    if (inputs.amountAmbiguous) score *= 0.8
  }

  if (needsCustomer) {
    if (inputs.customerFound) score += 0.04
    else score *= 0.75
  }

  switch (inputs.customerResolution) {
    case 'fuzzy':
      score *= 0.92
      break
    case 'ambiguous':
      score *= 0.7
      break
    case 'unknown':
      score *= 0.85
      break
    default:
      break
  }

  if (inputs.languageConfidence < 0.5) score *= 0.95

  return Math.round(Math.min(1, Math.max(0, score)) * 100) / 100
}

// ---------------------------------------------------------------------------
// Evaluation: confirm / clarify / reject
// ---------------------------------------------------------------------------

export type ClarificationReason =
  | 'missing_amount'
  | 'invalid_amount'
  | 'ambiguous_amount'
  | 'missing_customer'
  | 'ambiguous_customer'
  | 'unknown_customer'
  | 'missing_due_date'
  | 'low_confidence'
  | 'unrecognized_intent'

export type ConfidenceLevel = 'high' | 'medium' | 'low'

export interface ExtractionEvaluation {
  decision: 'confirm' | 'clarify' | 'reject'
  level: ConfidenceLevel
  reasons: ClarificationReason[]
  missingFields: ExtractionField[]
  /** The single field to ask for next (null when confirming). */
  expectedField: ExtractionField | null
  /** Read amounts in words + "check carefully" lead-in. */
  requiresExplicitConfirmation: boolean
  clarificationPrompt: string | null
}

const REQUIRED_FIELDS: Record<VoiceIntent, readonly ExtractionField[]> = {
  CREDIT: ['amount', 'customer_name'],
  PAYMENT: ['amount', 'customer_name'],
  SALE: ['amount'],
  EXPENSE: ['amount'],
  REMINDER: ['customer_name', 'due_date'],
  QUERY: [],
  UNDO: [],
  CORRECTION: [],
  UNKNOWN: [],
}

export function getConfidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= CONFIDENCE_THRESHOLDS.high) return 'high'
  if (confidence >= CONFIDENCE_THRESHOLDS.medium) return 'medium'
  return 'low'
}

export interface EvaluateOptions {
  language: VoiceLanguageId
  highValueThresholdInr?: number
  /** True when a known-customer list was supplied to extraction (enables unknown/ambiguous checks). */
  customersChecked?: boolean
}

export function evaluateExtraction(
  extraction: VoiceExtraction,
  options: EvaluateOptions,
): ExtractionEvaluation {
  const { language } = options
  const level = getConfidenceLevel(extraction.confidence)
  const reasons: ClarificationReason[] = []
  const missingFields: ExtractionField[] = []

  if (extraction.intent === 'UNKNOWN') {
    return {
      decision: 'reject',
      level,
      reasons: ['unrecognized_intent'],
      missingFields: [],
      expectedField: null,
      requiresExplicitConfirmation: false,
      clarificationPrompt: buildClarificationPrompt('low_confidence', language),
    }
  }

  const amountAmbiguous = extraction.warnings.includes('ambiguous_amount')

  for (const field of REQUIRED_FIELDS[extraction.intent]) {
    if (field === 'amount') {
      if (extraction.amount === null) {
        missingFields.push('amount')
        reasons.push(amountAmbiguous ? 'ambiguous_amount' : 'missing_amount')
      } else if (!(extraction.amount > 0) || extraction.amount > IMPLAUSIBLE_AMOUNT_INR) {
        missingFields.push('amount')
        reasons.push('invalid_amount')
      }
    } else if (field === 'customer_name' && !extraction.customer_name) {
      missingFields.push('customer_name')
      reasons.push('missing_customer')
    } else if (field === 'due_date' && !extraction.due_date) {
      missingFields.push('due_date')
      reasons.push('missing_due_date')
    }
  }

  const customerRequired = CUSTOMER_REQUIRED.has(extraction.intent)
  if (options.customersChecked && extraction.customer_name && !extraction.customer_id) {
    if (extraction.candidate_customers.length >= 2) {
      reasons.push('ambiguous_customer')
      if (!missingFields.includes('customer_name')) missingFields.push('customer_name')
    } else if (customerRequired) {
      reasons.push('unknown_customer')
      if (!missingFields.includes('customer_name')) missingFields.push('customer_name')
    }
  }

  if (reasons.length > 0) {
    // Ask for exactly one thing at a time, most important first.
    const order: ClarificationReason[] = [
      'ambiguous_amount',
      'missing_amount',
      'invalid_amount',
      'ambiguous_customer',
      'unknown_customer',
      'missing_customer',
      'missing_due_date',
    ]
    const first = order.find((reason) => reasons.includes(reason)) ?? reasons[0]
    const expectedField: ExtractionField =
      first === 'ambiguous_amount' || first === 'missing_amount' || first === 'invalid_amount'
        ? 'amount'
        : first === 'missing_due_date'
          ? 'due_date'
          : 'customer_name'

    const promptKind =
      first === 'invalid_amount'
        ? 'missing_amount'
        : (first as Parameters<typeof buildClarificationPrompt>[0])

    return {
      decision: 'clarify',
      level,
      reasons,
      missingFields,
      expectedField,
      requiresExplicitConfirmation: false,
      clarificationPrompt: buildClarificationPrompt(promptKind, language, {
        names: extraction.candidate_customers.map((candidate) => candidate.name),
        spokenName: extraction.customer_name,
      }),
    }
  }

  if (level === 'low') {
    return {
      decision: 'clarify',
      level,
      reasons: ['low_confidence'],
      missingFields: [],
      expectedField: null,
      requiresExplicitConfirmation: false,
      clarificationPrompt: buildClarificationPrompt('low_confidence', language),
    }
  }

  const highValue = options.highValueThresholdInr ?? HIGH_VALUE_AMOUNT_INR
  const requiresExplicitConfirmation =
    level === 'medium' ||
    (extraction.amount !== null && extraction.amount >= highValue) ||
    extraction.warnings.length > 0

  return {
    decision: 'confirm',
    level,
    reasons: [],
    missingFields: [],
    expectedField: null,
    requiresExplicitConfirmation,
    clarificationPrompt: null,
  }
}

/** Writes an evaluation back onto the extraction so the UI/backend can see clarification state. */
export function applyEvaluation(
  extraction: VoiceExtraction,
  evaluation: ExtractionEvaluation,
): VoiceExtraction {
  return {
    ...extraction,
    needs_clarification: evaluation.decision !== 'confirm',
    clarification_fields: evaluation.missingFields,
    clarification_prompt: evaluation.clarificationPrompt,
  }
}
