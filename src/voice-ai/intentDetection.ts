import { containsKeyword, normalizeTranscript, toMatchKey } from './noiseHandler.ts'
import type { VoiceIntent } from './transactionSchema.ts'

/**
 * Rule-based intent classifier covering English, Hindi (Devanagari), Hinglish and Kannada.
 *
 * It is deliberately transparent (weighted keyword scoring) so every decision is explainable
 * and testable. An LLM classifier can run behind the backend later; the output shape stays
 * the same, and `transactionExtractor.extractTransactionHybrid` cross-checks the two.
 */

export interface IntentDetectionResult {
  intent: VoiceIntent
  /** 0..1 - how sure the classifier is about `intent` alone. */
  confidence: number
  scores: Record<VoiceIntent, number>
  matched: string[]
  runnerUp: VoiceIntent | null
  /** True when the winner and runner-up are close and the user should be asked. */
  ambiguous: boolean
}

type WeightedKeyword = readonly [keyword: string, weight: number]

interface IntentPattern {
  regex: RegExp
  weight: number
  label: string
}

const KEYWORDS: Record<Exclude<VoiceIntent, 'UNKNOWN'>, readonly WeightedKeyword[]> = {
  CREDIT: [
    ['udhaar', 4],
    ['udhar', 4],
    ['udhari', 4],
    ['udhaari', 4],
    ['on credit', 4],
    ['credit sale', 4],
    ['credit pe', 4],
    ['credit par', 4],
    ['credit', 3],
    ['on account', 3],
    ['khata', 2],
    ['baaki likh*', 3],
    ['baki likh*', 3],
    ['उधार', 4],
    ['उधारी', 4],
    ['बाकी लिख', 3],
    ['ಸಾಲ', 4],
    ['ಉದ್ರಿ', 4],
    ['ಬಾಕಿ ಬರೆ', 3],
  ],
  PAYMENT: [
    ['de diye', 3],
    ['de diya', 3],
    ['de di', 2],
    ['diye', 2],
    ['diya', 1],
    ['jama', 3],
    ['jama kiye', 3],
    ['jama kar*', 3],
    ['chukaya', 3],
    ['chuka diya', 3],
    ['chuka', 2],
    ['wasool', 3],
    ['received', 3],
    ['collected', 3],
    ['collection', 3],
    ['payment received', 4],
    ['payment', 2],
    ['paid me', 3],
    ['paid us', 3],
    ['paid', 2],
    ['settled', 3],
    ['repaid', 3],
    ['bheja', 2],
    ['bheje', 2],
    ['transferred', 2],
    ['दे दिए', 3],
    ['दे दिये', 3],
    ['दे दिया', 3],
    ['दिए', 2],
    ['दिये', 2],
    ['जमा', 3],
    ['चुका', 3],
    ['वसूल', 3],
    ['भुगतान', 3],
    ['पेमेंट', 2],
    ['मिले', 2],
    ['ಪಾವತಿ', 3],
    ['ಜಮಾ', 3],
    ['ಕೊಟ್ಟ', 2],
    ['ಬಂದಿದೆ', 2],
    ['ಬಂತು', 2],
    ['ವಸೂಲಿ', 3],
  ],
  SALE: [
    ['cash sale', 4],
    ['sale', 3],
    ['sold', 3],
    ['sell', 2],
    ['selling', 2],
    ['bikri', 3],
    ['becha', 3],
    ['bechi', 3],
    ['bech', 2],
    ['bik gaya', 3],
    ['maal diya', 4],
    ['बिक्री', 3],
    ['बेचा', 3],
    ['बिका', 3],
    ['बिक गया', 3],
    ['सेल', 3],
    ['ಮಾರಾಟ', 3],
    ['ಮಾರಿದೆ', 3],
  ],
  EXPENSE: [
    ['kharcha', 3],
    ['kharch', 3],
    ['kharche', 3],
    ['expense', 3],
    ['expenses', 3],
    ['spent', 3],
    ['spend', 2],
    ['paid for', 2],
    ['bill bhara', 3],
    ['bill pay', 2],
    ['bijli', 2],
    ['electricity', 2],
    ['transport', 2],
    ['freight', 2],
    ['rent', 2],
    ['kiraya', 2],
    ['salary', 2],
    ['tankhwah', 2],
    ['pagar', 2],
    ['petrol', 2],
    ['diesel', 2],
    ['packaging', 2],
    ['खर्चा', 3],
    ['खर्च', 3],
    ['किराया', 2],
    ['बिजली', 2],
    ['तनख्वाह', 2],
    ['ट्रांसपोर्ट', 2],
    ['ಖರ್ಚು', 3],
    ['ವೆಚ್ಚ', 3],
    ['ಬಾಡಿಗೆ', 2],
    ['ಸಂಬಳ', 2],
  ],
  QUERY: [
    ['kitna', 4],
    ['kitne', 4],
    ['kitni', 4],
    ['how much', 4],
    ['how many', 3],
    ['what is', 2],
    ['whats', 2],
    ['what are', 2],
    ['show me', 2],
    ['tell me', 2],
    ['batao', 3],
    ['bata do', 3],
    ['bataiye', 3],
    ['dikhao', 3],
    ['dikha do', 3],
    ['baaki hai', 3],
    ['baki hai', 3],
    ['balance', 2],
    ['outstanding', 2],
    ['owe', 2],
    ['owes', 2],
    ['कितना', 4],
    ['कितने', 4],
    ['कितनी', 4],
    ['बताओ', 3],
    ['बताइए', 3],
    ['दिखाओ', 3],
    ['बाकी है', 3],
    ['ಎಷ್ಟು', 4],
    ['ತೋರಿಸಿ', 3],
  ],
  UNDO: [
    ['hata do', 4],
    ['hata de', 4],
    ['hata dijiye', 4],
    ['hatao', 4],
    ['hatana', 3],
    ['undo', 4],
    ['delete last', 4],
    ['remove last', 4],
    ['cancel last', 4],
    ['scratch that', 4],
    ['revert', 3],
    ['last entry', 2],
    ['pichli entry', 3],
    ['aakhri entry', 3],
    ['akhri entry', 3],
    ['galat entry', 3],
    ['entry delete', 3],
    ['delete', 2],
    ['remove', 2],
    ['हटा दो', 4],
    ['हटा दें', 4],
    ['हटाओ', 4],
    ['डिलीट', 3],
    ['पिछली एंट्री', 3],
    ['आखिरी एंट्री', 3],
    ['ಅಳಿಸಿ', 4],
    ['ತೆಗೆದುಹಾಕಿ', 4],
    ['ತೆಗೆದು ಹಾಕಿ', 4],
    ['ಕೊನೆಯ ಎಂಟ್ರಿ', 3],
    ['ರದ್ದು ಮಾಡಿ', 3],
  ],
  REMINDER: [
    ['remind', 4],
    ['reminder', 4],
    ['yaad dila*', 4],
    ['yaad dilao', 4],
    ['yaad rakhna', 2],
    ['याद दिला', 4],
    ['रिमाइंडर', 4],
    ['ಜ್ಞಾಪಿಸ', 4],
    ['ನೆನಪಿಸ', 4],
    ['ರಿಮೈಂಡರ್', 4],
  ],
  CORRECTION: [
    ['actually', 2],
    ['i meant', 4],
    ['make it', 3],
    ['change to', 3],
    ['change it to', 3],
    ['badal do', 3],
    ['galat', 2],
    ['wrong', 2],
    ['sorry', 1],
    ['बदल दो', 3],
    ['गलत', 2],
    ['ಬದಲಿಸಿ', 3],
  ],
}

const PATTERNS: Record<Exclude<VoiceIntent, 'UNKNOWN'>, readonly IntentPattern[]> = {
  CREDIT: [],
  PAYMENT: [
    {
      regex: /\bne\b.*\b(?:de diye|de diya|de di|diye|diya|bheje|bheja|jama|chukaya|chuka)\b/,
      weight: 3,
      label: '<name> ne ... diye',
    },
    {
      regex: /ने .*(?:दे दिए|दे दिये|दे दिया|दिए|दिये|दिया|जमा)/,
      weight: 3,
      label: '<name> ने ... दिए',
    },
    {
      regex: /\bse\b.*\b(?:mile|mila|mili|aaye|aaya)\b/,
      weight: 3,
      label: '<name> se ... mile',
    },
  ],
  SALE: [],
  EXPENSE: [
    // "Paid 500 rupees for transport" (shop is the payer) - but not "Suresh paid 500".
    { regex: /^paid\b.*\bfor\b/, weight: 3, label: 'paid ... for' },
  ],
  QUERY: [],
  UNDO: [],
  REMINDER: [],
  CORRECTION: [
    {
      regex: /^(?:nahi nahi|nahi|nahin|no|nope|not|actually|sorry|galat|wrong)\s+\S/,
      weight: 3,
      label: 'negation + content',
    },
    {
      regex: /^(?:नहीं|नही|गलत|ग़लत|ಅಲ್ಲ|ಇಲ್ಲ)\s+\S/,
      weight: 3,
      label: 'negation + content (Indic)',
    },
    { regex: /\b\d+\s+(?:tha|thi)\b/, weight: 3, label: '<n> tha' },
    { regex: /\d+\s+(?:था|थी)/, weight: 3, label: '<n> था' },
  ],
}

/** Tie-break order: earlier entries win when scores are equal. */
const PRIORITY: readonly Exclude<VoiceIntent, 'UNKNOWN'>[] = [
  'UNDO',
  'CORRECTION',
  'REMINDER',
  'QUERY',
  'CREDIT',
  'PAYMENT',
  'EXPENSE',
  'SALE',
]

const MIN_SCORE = 2

function emptyScores(): Record<VoiceIntent, number> {
  return {
    CREDIT: 0,
    PAYMENT: 0,
    SALE: 0,
    EXPENSE: 0,
    QUERY: 0,
    UNDO: 0,
    REMINDER: 0,
    CORRECTION: 0,
    UNKNOWN: 0,
  }
}

export function detectIntent(transcript: string): IntentDetectionResult {
  const key = toMatchKey(transcript)
  const raw = normalizeTranscript(transcript)
  const scores = emptyScores()
  const matched: string[] = []

  for (const intent of PRIORITY) {
    for (const [keyword, weight] of KEYWORDS[intent]) {
      if (containsKeyword(key, keyword)) {
        scores[intent] += weight
        matched.push(`${intent}:${keyword}`)
      }
    }
    for (const pattern of PATTERNS[intent]) {
      if (pattern.regex.test(key)) {
        scores[intent] += pattern.weight
        matched.push(`${intent}:/${pattern.label}/`)
      }
    }
  }

  if (/\?\s*$/.test(raw)) {
    scores.QUERY += 1
    matched.push('QUERY:?')
  }

  const ranked = [...PRIORITY].sort((a, b) => {
    const diff = scores[b] - scores[a]
    return diff !== 0 ? diff : PRIORITY.indexOf(a) - PRIORITY.indexOf(b)
  })

  let best = ranked[0]
  const second = ranked[1]

  // "Sold 5 bags ... on credit" / "credit sale" is a credit entry, not a cash sale.
  if (best === 'SALE' && scores.CREDIT >= 3) {
    best = 'CREDIT'
  }

  const topScore = scores[best]
  if (topScore < MIN_SCORE) {
    return {
      intent: 'UNKNOWN',
      confidence: topScore === 0 ? 0.1 : 0.3,
      scores,
      matched,
      runnerUp: null,
      ambiguous: false,
    }
  }

  const runnerUp = best === second ? ranked[2] : second
  const runnerScore = scores[runnerUp]
  const margin = topScore - runnerScore
  const base = Math.min(1, 0.45 + topScore * 0.1)
  const confidence = Math.round(base * (0.7 + 0.3 * (margin / topScore)) * 100) / 100

  return {
    intent: best,
    confidence,
    scores,
    matched,
    runnerUp: runnerScore >= MIN_SCORE ? runnerUp : null,
    ambiguous: runnerScore >= MIN_SCORE && margin <= 1,
  }
}
