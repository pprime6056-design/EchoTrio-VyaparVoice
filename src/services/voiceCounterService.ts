import { DEMO_VOICE_PRESETS } from '../data/voiceCounter.ts'
import type {
  ConfirmedDemoTransaction,
  CustomerExtractionResult,
  VoiceCounterService,
  VoiceDraftTransaction,
  VoicePaymentMethod,
  VoiceTransactionType,
} from '../types/index.ts'

export const DEFAULT_FALLBACK_CUSTOMER = 'Walk-in customer'

const NON_CUSTOMER_WORDS = new Set([
  'cash',
  'upi',
  'bank',
  'bank transfer',
  'neft',
  'imps',
  'rtgs',
  'card',
  'credit',
  'udhar',
  'account',
  'wallet',
  'gpay',
  'phonepe',
  'paytm',
  'cheque',
  'counter',
  'shop',
  'store',
  'today',
  'yesterday',
  'tomorrow',
  'sale',
  'purchase',
  'payment',
  'expense',
  'transport',
  'freight',
  'rent',
  'electricity',
  'item',
  'items',
  'bag',
  'bags',
  'i',
  'we',
  'you',
  'they',
  'he',
  'she',
  'it',
  'please',
  'add',
  'record',
  'create',
  'customer',
  'party',
  'walk-in customer',
])

const TRAILING_NOISE_WORDS = new Set([
  'for',
  'at',
  'on',
  'via',
  'through',
  'by',
  'using',
  'with',
  'against',
  'worth',
  'of',
  'in',
  'today',
  'yesterday',
  'please',
])

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function cleanNameCandidate(raw: string): string | null {
  const words = raw
    .trim()
    .replace(/^[:\-,\s]+|[,.;:!?'\s]+$/g, '')
    .split(/\s+/)
    .filter(Boolean)

  while (
    words.length > 0 &&
    TRAILING_NOISE_WORDS.has(words[words.length - 1].toLowerCase())
  ) {
    words.pop()
  }

  if (words.length === 0) return null

  const candidate = words.join(' ')
  const lower = candidate.toLowerCase()

  if (/^\d/.test(candidate)) return null
  if (/^(?:rs\.?|inr|rupees?)$/i.test(candidate)) return null
  if (NON_CUSTOMER_WORDS.has(lower)) return null

  // Preserve casing if the speaker/editor already provided mixed/upper case;
  // capitalize lowercase names cleanly.
  const hasUppercase = /[A-Z]/.test(candidate)
  if (hasUppercase) {
    return candidate
  }

  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * Extracts a customer or party name from common merchant voice transcript patterns.
 * Falls back to "Walk-in customer" only when no customer name is explicitly present.
 */
export function extractCustomerName(
  transcript: string,
): CustomerExtractionResult {
  const normalized = transcript.trim()
  if (!normalized) {
    return { customerName: DEFAULT_FALLBACK_CUSTOMER, source: 'fallback' }
  }

  // 1. Explicit label: "customer: Ramesh", "party Ramesh"
  const labelMatch = normalized.match(
    /\b(?:customer|party)\s*(?::|-)?\s*([A-Za-z][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)(?=\s*(?:,|;|\.|\b(?:for|at|on|via|through|by|of|worth|paid|bought|purchased|\d)\b|$))/i,
  )
  if (labelMatch?.[1]) {
    const cleaned = cleanNameCandidate(labelMatch[1])
    if (cleaned) {
      return { customerName: cleaned, source: 'label' }
    }
  }

  // 2. Leading customer subject before action verb:
  // e.g. "Ramesh purchased 3 items for 1200 rupees."
  const subjectMatch = normalized.match(
    /^\s*([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)\s+(?:purchased|bought|paid|sent|gave|ordered|took)\b/i,
  )
  if (subjectMatch?.[1]) {
    const cleaned = cleanNameCandidate(subjectMatch[1])
    if (cleaned) {
      return { customerName: cleaned, source: 'subject' }
    }
  }

  // 3. Preposition "to <Customer>" or "from <Customer>":
  // e.g. "Sold 5 bags of rice to Ramesh for 2500 rupees on credit."
  //      "Received 1500 rupees from Suresh through UPI."
  //      "Credit sale to Mahesh for 3500 rupees."
  const prepPattern =
    /\b(?:to|from)\s+([A-Za-z][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)(?=\s*(?:,|;|\.|\b(?:for|at|on|via|through|by|using|with|against|worth|of|in|\d)\b|$))/gi
  for (const match of normalized.matchAll(prepPattern)) {
    if (match[1]) {
      const cleaned = cleanNameCandidate(match[1])
      if (cleaned) {
        return { customerName: cleaned, source: 'preposition' }
      }
    }
  }

  // 4. Contextual "sale/bill/credit/payment for <Customer>":
  // e.g. "Add a credit sale for Sharma Kirana Store, 10 bags..."
  const contextForPattern =
    /\b(?:sale|bill|invoice|order|entry|credit|payment|receipt|collection)\s+for\s+([A-Za-z][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)(?=\s*(?:,|;|\.|\b(?:at|on|via|through|by|of|worth|\d)\b|$))/gi
  for (const match of normalized.matchAll(contextForPattern)) {
    if (match[1]) {
      const cleaned = cleanNameCandidate(match[1])
      if (cleaned) {
        return { customerName: cleaned, source: 'preposition' }
      }
    }
  }

  return { customerName: DEFAULT_FALLBACK_CUSTOMER, source: 'fallback' }
}

function detectPaymentMethod(text: string): VoicePaymentMethod {
  const lower = text.toLowerCase()
  if (/\b(upi|gpay|phonepe|paytm)\b/.test(lower)) return 'UPI'
  if (/\b(bank|neft|imps|rtgs|transfer)\b/.test(lower)) return 'Bank Transfer'
  if (/\b(credit|udhar|khata)\b/.test(lower)) return 'Credit'
  return 'Cash'
}

function detectTransactionType(
  text: string,
  customerResult: CustomerExtractionResult,
): VoiceTransactionType {
  const lower = text.toLowerCase()
  if (/\b(received|collection|collected)\b/.test(lower)) {
    return 'Payment Received'
  }
  if (/\b(expense|freight|rent|electricity|transport|salary)\b/.test(lower)) {
    return 'Expense'
  }
  if (/\b(purchased|bought)\b/.test(lower)) {
    // "<Customer> purchased 3 items..." represents a shop sale to that customer.
    if (customerResult.source === 'subject') {
      return 'Sale'
    }
    return 'Purchase'
  }
  if (/\b(purchase|restock)\b/.test(lower)) {
    return 'Purchase'
  }
  if (/\bpayment\b/.test(lower) && /\bfrom\b/.test(lower)) {
    return 'Payment Received'
  }
  return 'Sale'
}

function extractAmountsAndQuantity(text: string): {
  quantity: number
  unitPrice: number
  totalAmount: number
} {
  // Explicit unit price: "at 1,450 rupees per bag" / "at Rs 500 each"
  const unitPriceMatch = text.match(
    /\bat\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:rupees?|rs\.?|inr)?(?:\s*(?:per|each|a)\b)?/i,
  )
  // Explicit total price: "for 2500 rupees" / "received 1500 rupees" / "of 3500 rupees"
  const totalPriceMatch = text.match(
    /\b(?:for|received|collected|paid|of|worth|total)\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:rupees?|rs\.?|inr)?\b/i,
  )
  // Explicit quantity before item/unit
  const qtyMatch = text.match(
    /\b(\d+)\s+(?:bags?|boxes?|cartons?|items?|pieces?|pcs|kg|litres?|liters?|units?|packets?|bottles?|tins?)\b/i,
  )

  const quantity = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1

  if (unitPriceMatch?.[1]) {
    const unitPrice = Number(unitPriceMatch[1].replaceAll(',', ''))
    return {
      quantity,
      unitPrice,
      totalAmount: Math.round(quantity * unitPrice),
    }
  }

  if (totalPriceMatch?.[1]) {
    const totalAmount = Number(totalPriceMatch[1].replaceAll(',', ''))
    const unitPrice = quantity > 1 ? Math.round(totalAmount / quantity) : totalAmount
    return {
      quantity,
      unitPrice,
      totalAmount,
    }
  }

  const numericTokens = Array.from(
    text.matchAll(/\b\d[\d,]*(?:\.\d+)?\b/g),
  ).map((match) => Number(match[0].replaceAll(',', '')))

  if (numericTokens.length >= 2 && numericTokens[0] > 0 && numericTokens[0] <= 500) {
    const inferredQty = numericTokens[0]
    const inferredTotal = numericTokens[1]
    return {
      quantity: inferredQty,
      unitPrice: Math.round(inferredTotal / inferredQty),
      totalAmount: inferredTotal,
    }
  }

  const fallbackAmount = numericTokens[0] ?? 0
  return {
    quantity,
    unitPrice: quantity > 1 ? Math.round(fallbackAmount / quantity) : fallbackAmount,
    totalAmount: fallbackAmount,
  }
}

function extractDescription(
  text: string,
  transactionType: VoiceTransactionType,
  paymentMethod: VoicePaymentMethod,
): string {
  // Pattern: "<qty> <unit/item> (of <item>)" e.g. "5 bags of rice", "3 items", "10 bags Basmati Rice"
  const itemPhraseMatch = text.match(
    /\b\d+\s+((?:bags?|boxes?|cartons?|items?|pieces?|pcs|kg|litres?|liters?|units?|packets?|bottles?|tins?)(?:\s+of)?(?:\s+[A-Za-z][A-Za-z0-9-]*){0,3}?)(?=\s*(?:,|;|\.|\b(?:to|from|for|at|on|via|through|by)\b|$))/i,
  )
  if (itemPhraseMatch?.[1]) {
    const phrase = itemPhraseMatch[1].trim()
    return phrase.charAt(0).toUpperCase() + phrase.slice(1)
  }

  if (transactionType === 'Payment Received') {
    return `${paymentMethod} payment received`
  }

  if (paymentMethod === 'Credit') {
    return 'Credit sale entry'
  }

  return text.trim() || 'General shop item'
}

/**
 * Pure synchronous transcript parser used by the demo VoiceCounterService.
 */
export function parseVoiceTranscript(
  transcript: string,
): VoiceDraftTransaction {
  const normalized = transcript.trim()
  const matchedPreset = DEMO_VOICE_PRESETS.find(
    (preset) => preset.transcript.toLowerCase() === normalized.toLowerCase(),
  )

  if (matchedPreset) {
    return { ...matchedPreset.parsedDraft }
  }

  const customerResult = extractCustomerName(normalized)
  const paymentMethod = detectPaymentMethod(normalized)
  const transactionType = detectTransactionType(normalized, customerResult)
  const { quantity, unitPrice, totalAmount } =
    extractAmountsAndQuantity(normalized)
  const description = extractDescription(
    normalized,
    transactionType,
    paymentMethod,
  )

  return {
    customerName: customerResult.customerName,
    description,
    quantity,
    unitPrice,
    totalAmount,
    paymentMethod,
    transactionType,
  }
}

/**
 * Simulated VoiceCounterService for Demo Mode.
 * Replace `parseTranscript` and `submitDemoTransaction` with live speech recognition,
 * AI transaction parsing, and API persistence in production.
 */
export const demoVoiceCounterService: VoiceCounterService = {
  async parseTranscript(transcript: string): Promise<VoiceDraftTransaction> {
    await delay(650)
    return parseVoiceTranscript(transcript)
  },

  async submitDemoTransaction(
    draft: VoiceDraftTransaction,
  ): Promise<ConfirmedDemoTransaction> {
    await delay(250)

    const suffix = String(Math.floor(1000 + Math.random() * 9000))
    const recordedAt = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date())

    return {
      referenceId: `VV-DEMO-${suffix}`,
      recordedAt,
      draft: { ...draft },
    }
  },
}
