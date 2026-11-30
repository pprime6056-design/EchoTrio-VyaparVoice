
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

const NAME_ALIASES: Record<string, string> = {
  'जयंत': 'Jayanth',
  'जयंथ': 'Jayanth',
  'जायंत': 'Jayanth',
  'जयन्त': 'Jayanth',
  'jayant': 'Jayanth',
  'jayanth': 'Jayanth',
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[₹]/g, ' rupees ')
    .replace(/[,\u0964।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Words that end a spoken customer name ("to Ramesh FOR 2500", "from Suresh THROUGH UPI").
const NAME_STOP_WORDS = new Set([
  'for', 'through', 'via', 'on', 'in', 'with', 'at', 'by', 'and', 'of',
  'rupees', 'rupee', 'rs', 'inr', 'cash', 'upi', 'credit', 'udhar',
  'today', 'yesterday', 'worth', 'paid', 'using',
])

function trimAtStopWord(raw: string): string {
  const kept: string[] = []
  for (const word of raw.trim().split(/\s+/)) {
    const bare = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
    if (!bare || NAME_STOP_WORDS.has(bare) || /^[\d₹]/.test(word)) break
    kept.push(word)
  }
  return kept.join(' ')
}

function cleanCustomerName(raw: string): string | null {
  const cleaned = trimAtStopWord(raw)
    .trim()
    .replace(/^[\s:,-]+|[\s:,.!?-]+$/g, '')
    .replace(/\s+/g, ' ')

  if (!cleaned) return null

  const alias = NAME_ALIASES[cleaned.toLowerCase()]
  if (alias) return alias

  return cleaned
    .split(' ')
    .map((word) =>
      word.length > 0
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word,
    )
    .join(' ')
}


export function extractCustomerName(
  transcript: string,
): CustomerExtractionResult {
  const text = transcript
    .normalize('NFC')
    .trim()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim()

  if (!text) {
    return {
      customerName: DEFAULT_FALLBACK_CUSTOMER,
      source: 'fallback',
    }
  }

  // Match Devanagari letters AND combining marks.
  // Example: "जयंत के नाम ₹500 उधर लिख दो"
  const hindiNameMatch = text.match(
    /^([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+){0,1})\s+(?:के\s+नाम|के\s+लिए|का\s+नाम)/u,
  )

  if (hindiNameMatch?.[1]) {
    const name = cleanCustomerName(hindiNameMatch[1])

    if (name) {
      return {
        customerName: name,
        source: 'label',
      }
    }
  }

  // Hinglish: "Jayanth ke naam..."
  const hinglishNameMatch = text.match(
    /^([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+){0,1})\s+(?:ke\s+naam|ka\s+naam|ko|ke\s+liye)/iu,
  )

  if (hinglishNameMatch?.[1]) {
    const name = cleanCustomerName(hinglishNameMatch[1])

    if (name) {
      return {
        customerName: name,
        source: 'label',
      }
    }
  }

  // Payment: "Jayanth ne 200 rupaye de diye"
  const paymentNameMatch = text.match(
    /^([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+){0,1})\s+(?:ने|ne)/iu,
  )

  if (paymentNameMatch?.[1]) {
    const name = cleanCustomerName(paymentNameMatch[1])

    if (name) {
      return {
        customerName: name,
        source: 'subject',
      }
    }
  }

  // English customer label
  const explicitCustomerMatch = text.match(
    /\b(?:customer|party)\s*(?::|-)?\s*([A-Za-z][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,2})/i,
  )

  if (explicitCustomerMatch?.[1]) {
    const name = cleanCustomerName(explicitCustomerMatch[1])

    if (name) {
      return {
        customerName: name,
        source: 'label',
      }
    }
  }

  // English: "Ramesh paid..." or "Ramesh bought..."
  const englishSubjectMatch = text.match(
    /^\s*([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,1}?)\s+(?:purchased|bought|paid|sent|gave|ordered|took)\b/i,
  )

  if (englishSubjectMatch?.[1]) {
    const name = cleanCustomerName(englishSubjectMatch[1])

    if (name) {
      return {
        customerName: name,
        source: 'subject',
      }
    }
  }

  // English: "to Ramesh" / "from Suresh"
  const prepositionMatch = text.match(
    /\b(?:to|from)\s+([A-Za-z][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,2})/i,
  )

  if (prepositionMatch?.[1]) {
    const name = cleanCustomerName(prepositionMatch[1])

    if (name) {
      return {
        customerName: name,
        source: 'preposition',
      }
    }
  }

  return {
    customerName: DEFAULT_FALLBACK_CUSTOMER,
    source: 'fallback',
  }
}


function isCreditText(text: string): boolean {
  const lower = normalizeText(text)

  return (
    /\b(credit|udhar|udh[aā]r|khata)\b/.test(lower) ||
    /उधार|उधर|खाते|खाता|खातें/.test(text)
  )
}

function detectPaymentMethod(text: string): VoicePaymentMethod {
  const lower = normalizeText(text)

  if (/\b(upi|gpay|phonepe|paytm)\b/.test(lower)) {
    return 'UPI'
  }

  if (/\b(bank|neft|imps|rtgs|transfer)\b/.test(lower)) {
    return 'Bank Transfer'
  }

  if (isCreditText(text)) {
    return 'Credit'
  }

  return 'Cash'
}

function detectTransactionType(
  text: string,
  customerResult: CustomerExtractionResult,
): VoiceTransactionType {
  const lower = normalizeText(text)

  // Payment received
  if (
    /\b(received|collection|collected|payment received|paid back|repaid)\b/.test(
      lower,
    ) ||
    /दे दिए|दे दिया|दिए|जमा कर|जमा किया|भुगतान मिला|पैसे दिए|रुपये दिए|वापस दे/.test(
      text,
    )
  ) {
    return 'Payment Received'
  }

  // Expense
  if (
    /\b(expense|freight|rent|electricity|transport|salary|spent|cost)\b/.test(
      lower,
    ) ||
    /खर्च|किराया|बिजली|वेतन|खरीद लिया|खरीदा/.test(text)
  ) {
    return 'Expense'
  }

  // Stock purchase
  if (
    /\b(purchase|restock|bought stock|purchased stock)\b/.test(lower) ||
    /स्टॉक खरीदा|माल खरीदा|सामान खरीदा/.test(text)
  ) {
    return 'Purchase'
  }

  // Credit sale: Sale + Credit payment method
  if (isCreditText(text)) {
    return 'Sale'
  }

  if (/\b(purchased|bought)\b/.test(lower)) {
    return customerResult.source === 'subject' ? 'Sale' : 'Purchase'
  }

  return 'Sale'
}

function convertHindiDigits(text: string): string {
  const hindiDigits = '०१२३४५६७८९'

  return text.replace(/[०-९]/g, (digit) =>
    String(hindiDigits.indexOf(digit)),
  )
}

const QUANTITY_UNITS =
  'bags?|items?|boxes?|box|packets?|packs?|pieces?|pcs|units?|bottles?|kg|kgs|kilos?|litres?|liters?|ltrs?|dozens?|cartons?|sacks?|tins?|boris?|किलो|पैकेट|बोरी|डिब्बे'

/** Reads "5 bags", "3 items", "4 boxes" etc. Defaults to 1 when no unit is spoken. */
function extractQuantity(text: string): number {
  const match = text.match(
    new RegExp(String.raw`(\d+(?:\.\d+)?)\s*(?:${QUANTITY_UNITS})(?![\p{L}])`, 'iu'),
  )
  const quantity = match?.[1] ? Number(match[1]) : 1
  return Number.isFinite(quantity) && quantity > 0 ? quantity : 1
}

function extractAmountsAndQuantity(text: string): {
  quantity: number
  unitPrice: number
  totalAmount: number
} {
  const normalized = convertHindiDigits(text)

  // ₹500, Rs. 500, INR 500
  const currencyAmountMatch = normalized.match(
    /(?:₹|rs\.?|inr)\s*(\d[\d,]*(?:\.\d+)?)/i,
  )

  // 500 rupees, 500 रुपये, 500 रुपया
  const rupeeWordMatch = normalized.match(
    /(\d[\d,]*(?:\.\d+)?)\s*(?:rupees?|रुपये|रुपया|रू)/i,
  )

  const amountMatch = currencyAmountMatch ?? rupeeWordMatch

  if (amountMatch?.[1]) {
    const amount = Number(amountMatch[1].replace(/,/g, ''))

    if (Number.isFinite(amount)) {
      const quantity = extractQuantity(normalized)
      return {
        quantity,
        unitPrice: Math.round((amount / quantity) * 100) / 100,
        totalAmount: amount,
      }
    }
  }

  // Generic numeric fallback
  const numbers = Array.from(
    normalized.matchAll(/\b\d[\d,]*(?:\.\d+)?\b/g),
  ).map((match) => Number(match[0].replace(/,/g, '')))

  const amount = numbers.length > 0 ? numbers[numbers.length - 1] : 0

  return {
    quantity: 1,
    unitPrice: amount,
    totalAmount: amount,
  }
}

function extractDescription(
  text: string,
  transactionType: VoiceTransactionType,
  paymentMethod: VoicePaymentMethod,
): string {
  if (transactionType === 'Payment Received') {
    return `${paymentMethod} payment received`
  }

  if (transactionType === 'Expense') {
    return 'Shop expense'
  }

  if (transactionType === 'Purchase') {
    return 'Stock purchase'
  }

  if (paymentMethod === 'Credit') {
    return 'Credit sale entry'
  }

  return text.trim() || 'General shop item'
}

export function parseVoiceTranscript(
  transcript: string,
): VoiceDraftTransaction {
  const normalized = transcript.trim()

  // Keep existing demo preset behavior
  const matchedPreset = DEMO_VOICE_PRESETS.find(
    (preset) =>
      preset.transcript.toLowerCase() === normalized.toLowerCase(),
  )

  if (matchedPreset) {
    return { ...matchedPreset.parsedDraft }
  }

  const customerResult = extractCustomerName(normalized)
  const paymentMethod = detectPaymentMethod(normalized)
  const transactionType = detectTransactionType(
    normalized,
    customerResult,
  )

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export const demoVoiceCounterService: VoiceCounterService = {
  async parseTranscript(
    transcript: string,
  ): Promise<VoiceDraftTransaction> {
    await delay(300)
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
