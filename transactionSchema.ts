import type { VoiceDraftTransaction, VoiceLanguageId } from '../types/index.ts'

/**
 * VyaparVoice voice/AI output contract (owner: Komal).
 *
 * Core contract (agreed in "Team Roles & Workflow", section 6) - these six fields
 * are what Dinesh's backend receives from the AI layer:
 *
 *   { "intent": "CREDIT", "customer_name": "Ramesh", "amount": 500,
 *     "description": null, "due_date": null, "confidence": 0.94 }
 *
 * Rules:
 *  - `amount` is in INR rupees (not paise). Use `toAmountPaise()` when the backend
 *    expects `amount_paise bigint`. Whether the wire format stays rupees or switches to
 *    paise is an open item in docs/integration-contracts-draft.md section 3.
 *  - Unknown values are `null`; the AI layer must never invent them.
 *  - `due_date` is an ISO `YYYY-MM-DD` date (Asia/Kolkata) or null.
 *  - The AI layer NEVER writes to the database. Output is a draft; only a confirmed
 *    draft is handed to the backend through `TransactionSubmitter`, which validates again.
 */

// ---------------------------------------------------------------------------
// Intents
// ---------------------------------------------------------------------------

export const VOICE_INTENTS = [
  'CREDIT',
  'PAYMENT',
  'SALE',
  'EXPENSE',
  'QUERY',
  'UNDO',
  'REMINDER',
  'CORRECTION',
  'UNKNOWN',
] as const

export type VoiceIntent = (typeof VOICE_INTENTS)[number]

export const TRANSACTION_INTENTS = ['CREDIT', 'PAYMENT', 'SALE', 'EXPENSE'] as const

/** Intents that map 1-to-1 onto `public.transactions.transaction_type`. */
export type TransactionIntent = (typeof TRANSACTION_INTENTS)[number]

export function isTransactionIntent(intent: VoiceIntent): intent is TransactionIntent {
  return (TRANSACTION_INTENTS as readonly string[]).includes(intent)
}

export type ExtractionPaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CREDIT'

export type ExtractionField =
  | 'intent'
  | 'customer_name'
  | 'amount'
  | 'due_date'
  | 'description'

export interface CandidateCustomer {
  id: string
  name: string
  /** 0..1 phonetic similarity to the spoken name. */
  score: number
}

// ---------------------------------------------------------------------------
// Extraction output
// ---------------------------------------------------------------------------

export interface VoiceExtractionCore {
  intent: VoiceIntent
  customer_name: string | null
  /** INR rupees. */
  amount: number | null
  description: string | null
  /** ISO date `YYYY-MM-DD`. */
  due_date: string | null
  /** 0..1 - AI confidence only; backend validation is separate. */
  confidence: number
}

export interface VoiceExtraction extends VoiceExtractionCore {
  language: VoiceLanguageId
  /** Normalized transcript the extraction was produced from. */
  transcript: string
  /** Set only when the spoken name resolved confidently to one known customer. */
  customer_id: string | null
  candidate_customers: CandidateCustomer[]
  payment_method: ExtractionPaymentMethod | null
  quantity: number | null
  unit_price: number | null
  needs_clarification: boolean
  clarification_fields: ExtractionField[]
  clarification_prompt: string | null
  warnings: string[]
}

export function createEmptyExtraction(
  overrides: Partial<VoiceExtraction> = {},
): VoiceExtraction {
  return {
    intent: 'UNKNOWN',
    customer_name: null,
    amount: null,
    description: null,
    due_date: null,
    confidence: 0,
    language: 'en',
    transcript: '',
    customer_id: null,
    candidate_customers: [],
    payment_method: null,
    quantity: null,
    unit_price: null,
    needs_clarification: false,
    clarification_fields: [],
    clarification_prompt: null,
    warnings: [],
    ...overrides,
  }
}

/** Strips an extraction down to the six agreed contract fields. */
export function toContractJson(extraction: VoiceExtraction): VoiceExtractionCore {
  return {
    intent: extraction.intent,
    customer_name: extraction.customer_name,
    amount: extraction.amount,
    description: extraction.description,
    due_date: extraction.due_date,
    confidence: extraction.confidence,
  }
}

export function toAmountPaise(amountInr: number): number {
  return Math.round(amountInr * 100)
}

export function fromAmountPaise(amountPaise: number): number {
  return amountPaise / 100
}

// ---------------------------------------------------------------------------
// Validation (used for LLM JSON and any external AI response)
// ---------------------------------------------------------------------------

export type ExtractionValidationResult =
  | { ok: true; value: VoiceExtraction; warnings: string[] }
  | { ok: false; errors: string[] }

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const LANGUAGES: readonly VoiceLanguageId[] = ['en', 'hi', 'hinglish', 'kn']
const PAYMENT_METHODS: readonly ExtractionPaymentMethod[] = [
  'CASH',
  'UPI',
  'BANK_TRANSFER',
  'CREDIT',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  )
}

/**
 * Validates untrusted JSON (e.g. LLM output) against the contract. Unknown extra keys are
 * ignored; missing optional keys get safe defaults. Unknown scalar values must be `null`.
 */
export function validateExtraction(input: unknown): ExtractionValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!isRecord(input)) {
    return { ok: false, errors: ['Extraction must be a JSON object.'] }
  }

  const intent = input.intent
  if (typeof intent !== 'string' || !(VOICE_INTENTS as readonly string[]).includes(intent)) {
    errors.push(`intent must be one of ${VOICE_INTENTS.join(', ')}.`)
  }

  let customerName: string | null = null
  if (input.customer_name !== null && input.customer_name !== undefined) {
    if (typeof input.customer_name !== 'string') {
      errors.push('customer_name must be a string or null.')
    } else {
      const trimmed = input.customer_name.trim()
      if (trimmed.length > 120) errors.push('customer_name must be at most 120 characters.')
      customerName = trimmed.length > 0 ? trimmed : null
    }
  }

  let amount: number | null = null
  if (input.amount !== null && input.amount !== undefined) {
    if (typeof input.amount !== 'number' || !Number.isFinite(input.amount)) {
      errors.push('amount must be a finite number or null.')
    } else if (input.amount <= 0) {
      errors.push('amount must be greater than 0.')
    } else {
      amount = Math.round(input.amount * 100) / 100
    }
  }

  let description: string | null = null
  if (input.description !== null && input.description !== undefined) {
    if (typeof input.description !== 'string') {
      errors.push('description must be a string or null.')
    } else {
      const trimmed = input.description.trim()
      if (trimmed.length > 1000) errors.push('description must be at most 1000 characters.')
      description = trimmed.length > 0 ? trimmed : null
    }
  }

  let dueDate: string | null = null
  if (input.due_date !== null && input.due_date !== undefined) {
    if (typeof input.due_date !== 'string' || !isValidIsoDate(input.due_date)) {
      errors.push('due_date must be an ISO YYYY-MM-DD date or null.')
    } else {
      dueDate = input.due_date
    }
  }

  let confidence = 0
  if (typeof input.confidence !== 'number' || !Number.isFinite(input.confidence)) {
    errors.push('confidence must be a number between 0 and 1.')
  } else if (input.confidence < 0 || input.confidence > 1) {
    errors.push('confidence must be between 0 and 1.')
  } else {
    confidence = input.confidence
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  const language: VoiceLanguageId = LANGUAGES.includes(input.language as VoiceLanguageId)
    ? (input.language as VoiceLanguageId)
    : 'en'

  let paymentMethod: ExtractionPaymentMethod | null = null
  if (typeof input.payment_method === 'string') {
    if (PAYMENT_METHODS.includes(input.payment_method as ExtractionPaymentMethod)) {
      paymentMethod = input.payment_method as ExtractionPaymentMethod
    } else {
      warnings.push(`Ignored unknown payment_method "${input.payment_method}".`)
    }
  }

  const positiveOrNull = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null

  const value = createEmptyExtraction({
    intent: intent as VoiceIntent,
    customer_name: customerName,
    amount,
    description,
    due_date: dueDate,
    confidence,
    language,
    transcript: typeof input.transcript === 'string' ? input.transcript : '',
    payment_method: paymentMethod,
    quantity: positiveOrNull(input.quantity),
    unit_price: positiveOrNull(input.unit_price),
    warnings,
  })

  return { ok: true, value, warnings }
}

/**
 * JSON Schema for LLM structured output. Keep the Edge Function prompt/response format
 * in sync with this object.
 */
export const LLM_EXTRACTION_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['intent', 'customer_name', 'amount', 'description', 'due_date', 'confidence'],
  properties: {
    intent: { type: 'string', enum: [...VOICE_INTENTS] },
    customer_name: { type: ['string', 'null'], maxLength: 120 },
    amount: { type: ['number', 'null'], exclusiveMinimum: 0 },
    description: { type: ['string', 'null'], maxLength: 1000 },
    due_date: { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    payment_method: { type: ['string', 'null'], enum: [...PAYMENT_METHODS, null] },
    quantity: { type: ['number', 'null'], exclusiveMinimum: 0 },
    unit_price: { type: ['number', 'null'], exclusiveMinimum: 0 },
  },
} as const

// ---------------------------------------------------------------------------
// Backend handoff (AI layer -> Dinesh's validated functions)
// ---------------------------------------------------------------------------

/** Payload sent to the backend only AFTER the shopkeeper confirmed the draft. */
export interface ConfirmedVoiceTransaction {
  intent: TransactionIntent
  customer_id: string | null
  customer_name: string | null
  /** INR rupees. */
  amount: number
  /** Same amount in paise (`public.transactions.amount_paise`). */
  amount_paise: number
  description: string | null
  due_date: string | null
  payment_method: ExtractionPaymentMethod | null
  entry_method: 'voice'
  /** Stable across retries of the same confirmed draft. */
  idempotency_key: string
  confidence: number
  transcript: string
  language: VoiceLanguageId
  confirmed_at: string
}

export interface SubmitTransactionResult {
  transactionId: string
  /** Customer balance after the entry, in INR rupees, when the backend returns it. */
  customerBalance?: number | null
}

/** Implemented by Dinesh's Supabase adapter (e.g. wrapping `record_transaction`). */
export interface TransactionSubmitter {
  submitConfirmedTransaction(
    payload: ConfirmedVoiceTransaction,
  ): Promise<SubmitTransactionResult>
}

export function generateIdempotencyKey(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (cryptoApi?.randomUUID) {
    return cryptoApi.randomUUID()
  }
  // RFC 4122 v4 fallback for very old WebViews.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const r = Math.floor(Math.random() * 16)
    const v = char === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** Final guard before handoff. Throws if the draft is not safe to submit. */
export function buildConfirmedTransaction(
  extraction: VoiceExtraction,
  options: { idempotencyKey?: string; now?: Date } = {},
): ConfirmedVoiceTransaction {
  if (!isTransactionIntent(extraction.intent)) {
    throw new Error(`Intent ${extraction.intent} is not a ledger transaction.`)
  }
  if (extraction.amount === null || !(extraction.amount > 0)) {
    throw new Error('A positive amount is required before submitting.')
  }
  const needsCustomer = extraction.intent === 'CREDIT' || extraction.intent === 'PAYMENT'
  if (needsCustomer && !extraction.customer_name) {
    throw new Error(`${extraction.intent} requires a customer.`)
  }

  return {
    intent: extraction.intent,
    customer_id: extraction.customer_id,
    customer_name: extraction.customer_name,
    amount: extraction.amount,
    amount_paise: toAmountPaise(extraction.amount),
    description: extraction.description,
    due_date: extraction.due_date,
    payment_method:
      extraction.payment_method ?? (extraction.intent === 'CREDIT' ? 'CREDIT' : null),
    entry_method: 'voice',
    idempotency_key: options.idempotencyKey ?? generateIdempotencyKey(),
    confidence: extraction.confidence,
    transcript: extraction.transcript,
    language: extraction.language,
    confirmed_at: (options.now ?? new Date()).toISOString(),
  }
}

// ---------------------------------------------------------------------------
// Adapter for Anand's Voice Counter UI (`VoiceDraftTransaction`)
// ---------------------------------------------------------------------------

const WALK_IN_CUSTOMER = 'Walk-in customer'

/** Maps an AI extraction onto the draft shape the existing Voice Counter page edits. */
export function toVoiceDraftTransaction(extraction: VoiceExtraction): VoiceDraftTransaction {
  const quantity = extraction.quantity && extraction.quantity > 0 ? extraction.quantity : 1
  const totalAmount = extraction.amount ?? 0
  const unitPrice =
    extraction.unit_price ?? (quantity > 0 ? Math.round(totalAmount / quantity) : totalAmount)

  let transactionType: VoiceDraftTransaction['transactionType'] = 'Sale'
  let paymentMethod: VoiceDraftTransaction['paymentMethod'] = 'Cash'
  let fallbackDescription = 'Shop sale'

  switch (extraction.intent) {
    case 'CREDIT':
      transactionType = 'Sale'
      paymentMethod = 'Credit'
      fallbackDescription = 'Credit sale entry'
      break
    case 'PAYMENT':
      transactionType = 'Payment Received'
      fallbackDescription = 'Payment received'
      break
    case 'EXPENSE':
      transactionType = 'Expense'
      fallbackDescription = 'Shop expense'
      break
    default:
      break
  }

  if (extraction.intent !== 'CREDIT') {
    if (extraction.payment_method === 'UPI') paymentMethod = 'UPI'
    else if (extraction.payment_method === 'BANK_TRANSFER') paymentMethod = 'Bank Transfer'
    else if (extraction.payment_method === 'CREDIT') paymentMethod = 'Credit'
  }

  return {
    customerName: extraction.customer_name ?? WALK_IN_CUSTOMER,
    description: extraction.description ?? fallbackDescription,
    quantity,
    unitPrice,
    totalAmount,
    paymentMethod,
    transactionType,
  }
}
