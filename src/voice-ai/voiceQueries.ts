import type { VoiceLanguageId } from '../types/index.ts'
import { resolveCustomer, type KnownCustomer } from './confidenceHandler.ts'
import { containsKeyword, cleanTranscriptForParsing, toMatchKey } from './noiseHandler.ts'
import { extractCustomerName } from './transactionExtractor.ts'
import {
  buildClarificationPrompt,
  formatAmountSpoken,
  queryUnavailableMessage,
} from './voiceResponse.ts'

/**
 * Voice queries (roadmap Phase 10): "Suresh ka kitna baaki hai?", "aaj ki sale kitni hui?".
 *
 * Hard rule: figures come ONLY from the backend (`VoiceQueryPort`). If the backend cannot
 * answer, we say so - we never estimate or fabricate a financial number.
 */

export type VoiceQueryKind =
  | 'CUSTOMER_BALANCE'
  | 'PERIOD_SALES'
  | 'PERIOD_COLLECTIONS'
  | 'PERIOD_EXPENSES'
  | 'TOTAL_OUTSTANDING'
  | 'UNKNOWN'

export type QueryPeriod = 'today' | 'yesterday' | 'week'

export interface ParsedVoiceQuery {
  kind: VoiceQueryKind
  customer_name: string | null
  period: QueryPeriod
}

export interface PeriodSummary {
  sales: number
  expenses: number
  collections: number
  outstanding: number
}

/** Implemented by Dinesh's adapter. All amounts are INR rupees computed server-side. */
export interface VoiceQueryPort {
  getCustomerBalance(customerId: string): Promise<{ customerName: string; outstandingAmount: number }>
  getPeriodSummary(period: QueryPeriod): Promise<PeriodSummary>
}

const SALES_WORDS = ['sale', 'sales', 'bikri', 'becha', 'sold', 'बिक्री', 'सेल', 'ಮಾರಾಟ']
const COLLECTION_WORDS = ['collection', 'collections', 'collected', 'wasool', 'received', 'वसूली', 'वसूल', 'ವಸೂಲಿ', 'ಸಂಗ್ರಹ']
const EXPENSE_WORDS = ['expense', 'expenses', 'kharcha', 'kharch', 'खर्चा', 'खर्च', 'ಖರ್ಚು', 'ವೆಚ್ಚ']
const TOTAL_OUTSTANDING_WORDS = [
  'total baaki', 'sabka baaki', 'kul baaki', 'total outstanding', 'overall outstanding',
  'total udhaar', 'sabka udhaar', 'kul udhaar', 'total pending', 'कुल बाकी', 'सबका बाकी', 'कुल उधार',
]
const BALANCE_WORDS = [
  'baaki', 'baki', 'balance', 'outstanding', 'udhaar', 'owe', 'owes', 'due', 'pending',
  'बाकी', 'उधार', 'ಬಾಕಿ', 'ಸಾಲ',
]
const YESTERDAY_WORDS = ['yesterday', 'kal', 'कल', 'ನಿನ್ನೆ']
const WEEK_WORDS = ['week', 'hafte', 'hafta', 'हफ्ते', 'सप्ताह', 'ವಾರ']

function hasAny(key: string, words: readonly string[]): boolean {
  return words.some((word) => containsKeyword(key, word))
}

export function parseVoiceQuery(transcript: string): ParsedVoiceQuery {
  const cleaned = cleanTranscriptForParsing(transcript)
  const key = toMatchKey(cleaned)

  const period: QueryPeriod = hasAny(key, WEEK_WORDS)
    ? 'week'
    : hasAny(key, YESTERDAY_WORDS)
      ? 'yesterday'
      : 'today'

  const name = extractCustomerName(cleaned).name

  let kind: VoiceQueryKind = 'UNKNOWN'
  if (hasAny(key, TOTAL_OUTSTANDING_WORDS)) kind = 'TOTAL_OUTSTANDING'
  else if (name && hasAny(key, BALANCE_WORDS)) kind = 'CUSTOMER_BALANCE'
  else if (hasAny(key, EXPENSE_WORDS)) kind = 'PERIOD_EXPENSES'
  else if (hasAny(key, COLLECTION_WORDS)) kind = 'PERIOD_COLLECTIONS'
  else if (hasAny(key, SALES_WORDS)) kind = 'PERIOD_SALES'
  else if (hasAny(key, BALANCE_WORDS)) kind = 'CUSTOMER_BALANCE' // balance asked, name missing

  return { kind, customer_name: name, period }
}

export type VoiceQueryStatus =
  | 'answered'
  | 'needs_customer'
  | 'ambiguous_customer'
  | 'unknown_customer'
  | 'unavailable'
  | 'unsupported'

export interface VoiceQueryAnswer {
  status: VoiceQueryStatus
  spoken: string
  query: ParsedVoiceQuery
  /** Backend figures used to build the answer (for the UI card). */
  data: Record<string, number | string> | null
}

function periodLabel(period: QueryPeriod, language: VoiceLanguageId): string {
  const table: Record<QueryPeriod, Record<VoiceLanguageId, string>> = {
    today: { en: 'today', hi: 'आज', hinglish: 'aaj', kn: 'ಇಂದು' },
    yesterday: { en: 'yesterday', hi: 'कल', hinglish: 'kal', kn: 'ನಿನ್ನೆ' },
    week: { en: 'in the last 7 days', hi: 'पिछले 7 दिनों में', hinglish: 'pichle 7 din mein', kn: 'ಕಳೆದ 7 ದಿನಗಳಲ್ಲಿ' },
  }
  return table[period][language]
}

function answerText(
  kind: Exclude<VoiceQueryKind, 'UNKNOWN' | 'CUSTOMER_BALANCE'>,
  amount: number,
  period: QueryPeriod,
  language: VoiceLanguageId,
): string {
  const money = formatAmountSpoken(amount, language)
  const when = periodLabel(period, language)
  const templates: Record<typeof kind, Record<VoiceLanguageId, string>> = {
    PERIOD_SALES: {
      en: `Sales ${when} are ${money}.`,
      hi: `${when} की बिक्री ${money} है।`,
      hinglish: `${when} ki sale ${money} hai.`,
      kn: `${when} ಮಾರಾಟ ${money}.`,
    },
    PERIOD_COLLECTIONS: {
      en: `Collections ${when} are ${money}.`,
      hi: `${when} की वसूली ${money} है।`,
      hinglish: `${when} ki collection ${money} hai.`,
      kn: `${when} ವಸೂಲಿ ${money}.`,
    },
    PERIOD_EXPENSES: {
      en: `Expenses ${when} are ${money}.`,
      hi: `${when} का खर्चा ${money} है।`,
      hinglish: `${when} ka kharcha ${money} hai.`,
      kn: `${when} ಖರ್ಚು ${money}.`,
    },
    TOTAL_OUTSTANDING: {
      en: `Total outstanding across all customers is ${money}.`,
      hi: `सभी ग्राहकों का कुल बाकी ${money} है।`,
      hinglish: `Sabhi customers ka total baaki ${money} hai.`,
      kn: `ಎಲ್ಲಾ ಗ್ರಾಹಕರ ಒಟ್ಟು ಬಾಕಿ ${money}.`,
    },
  }
  return templates[kind][language]
}

export async function answerVoiceQuery(
  transcript: string,
  deps: {
    port: VoiceQueryPort
    customers?: readonly KnownCustomer[]
    language: VoiceLanguageId
  },
): Promise<VoiceQueryAnswer> {
  const { port, language } = deps
  const query = parseVoiceQuery(transcript)
  const none = (status: VoiceQueryStatus, spoken: string): VoiceQueryAnswer => ({
    status,
    spoken,
    query,
    data: null,
  })

  try {
    if (query.kind === 'UNKNOWN') {
      return none('unsupported', buildClarificationPrompt('low_confidence', language))
    }

    if (query.kind === 'CUSTOMER_BALANCE') {
      if (!query.customer_name) {
        return none('needs_customer', buildClarificationPrompt('missing_customer', language))
      }
      const resolution = resolveCustomer(query.customer_name, deps.customers)
      if (resolution.status === 'ambiguous') {
        return none(
          'ambiguous_customer',
          buildClarificationPrompt('ambiguous_customer', language, {
            names: resolution.candidates.map((candidate) => candidate.name),
          }),
        )
      }
      if (resolution.status === 'unknown' || (!resolution.customer && resolution.status !== 'unchecked')) {
        return none(
          'unknown_customer',
          buildClarificationPrompt('unknown_customer', language, { spokenName: query.customer_name }),
        )
      }
      if (!resolution.customer) {
        // No customer list was supplied, so the name cannot be tied to a backend record.
        return none('unavailable', queryUnavailableMessage(language))
      }

      const balance = await port.getCustomerBalance(resolution.customer.id)
      const money = formatAmountSpoken(balance.outstandingAmount, language)
      const name = balance.customerName
      const spoken =
        balance.outstandingAmount > 0
          ? {
              en: `${name} owes ${money}.`,
              hi: `${name} का ${money} बाकी है।`,
              hinglish: `${name} ka ${money} baaki hai.`,
              kn: `${name} ಅವರ ಬಾಕಿ ${money}.`,
            }[language]
          : {
              en: `${name} has nothing outstanding.`,
              hi: `${name} का कुछ बाकी नहीं है।`,
              hinglish: `${name} ka kuch baaki nahi hai.`,
              kn: `${name} ಅವರ ಬಾಕಿ ಇಲ್ಲ.`,
            }[language]
      return {
        status: 'answered',
        spoken,
        query,
        data: { customer: name, outstanding: balance.outstandingAmount },
      }
    }

    const summary = await port.getPeriodSummary(query.period)
    const amount =
      query.kind === 'PERIOD_SALES'
        ? summary.sales
        : query.kind === 'PERIOD_COLLECTIONS'
          ? summary.collections
          : query.kind === 'PERIOD_EXPENSES'
            ? summary.expenses
            : summary.outstanding

    return {
      status: 'answered',
      spoken: answerText(query.kind, amount, query.period, language),
      query,
      data: { period: query.period, amount },
    }
  } catch {
    return none('unavailable', queryUnavailableMessage(language))
  }
}
