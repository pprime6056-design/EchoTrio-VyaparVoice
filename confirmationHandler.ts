import { containsKeyword, toMatchKey } from './noiseHandler.ts'

/**
 * Understands the shopkeeper's reply to "Say yes to confirm, or no to cancel" and owns the
 * "no reply means no save" timeout rule (roadmap Units 7.2 and 7.4).
 *
 * A plain "nahi" cancels. "Nahi, 600 tha" (negation + new content) is a correction, not a cancel.
 */

export type ConfirmationReplyKind = 'CONFIRM' | 'CANCEL' | 'CORRECT' | 'REPEAT' | 'UNKNOWN'

export interface ConfirmationReply {
  kind: ConfirmationReplyKind
  matched: string[]
}

const YES_WORDS = [
  'haan', 'han', 'haa', 'haanji', 'ha ji', 'ji haan', 'theek', 'theek hai', 'thik hai', 'sahi',
  'sahi hai', 'yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'confirm', 'confirmed', 'correct',
  'right', 'sure', 'save', 'kar do', 'karo', 'kar de', 'done', 'proceed', 'barabar',
  'हाँ', 'हां', 'हा', 'जी हाँ', 'ठीक', 'ठीक है', 'सही', 'बराबर', 'कर दो', 'करो',
  'ಹೌದು', 'ಸರಿ', 'ಆಯ್ತು', 'ಓಕೆ', 'ಹಾಂ', 'ಹೂಂ',
] as const

const NO_WORDS = [
  'nahi', 'nahin', 'nai', 'no', 'nope', 'cancel', 'mat', 'mat karo', 'rehne do', 'rahne do',
  'chhodo', 'chodo', 'stop', 'galat', 'wrong',
  'नहीं', 'नही', 'रद्द', 'मत', 'छोड़ो', 'रहने दो', 'गलत',
  'ಬೇಡ', 'ಇಲ್ಲ', 'ರದ್ದು', 'ಅಲ್ಲ', 'ನಿಲ್ಲಿಸಿ',
] as const

const REPEAT_WORDS = [
  'repeat', 'again', 'say again', 'phir se', 'dobara', 'ek baar aur', 'fir se',
  'फिर से', 'दोबारा', 'ಮತ್ತೆ', 'ಇನ್ನೊಮ್ಮೆ',
] as const

const NEUTRAL_WORDS = new Set([
  'please', 'plz', 'ji', 'jee', 'hai', 'ho', 'hu', 'kar', 'karo', 'do', 'de', 'it', 'this', 'that',
  'the', 'entry', 'and', 'bhai', 'bhaiya', 'is', 'its', 'thanks', 'thank', 'you', 'ye', 'yeh',
  'jee', 'जी', 'है', 'को', 'ಅವರ',
])

function lexiconWords(lists: ReadonlyArray<readonly string[]>): Set<string> {
  const words = new Set<string>()
  for (const list of lists) {
    for (const phrase of list) {
      for (const word of phrase.split(' ')) words.add(word)
    }
  }
  return words
}

const LEXICON_WORDS = lexiconWords([YES_WORDS, NO_WORDS, REPEAT_WORDS])

function matchAll(key: string, words: readonly string[]): string[] {
  return words.filter((word) => containsKeyword(key, word))
}

export function classifyConfirmationReply(text: string): ConfirmationReply {
  const key = toMatchKey(text)
  if (!key) return { kind: 'UNKNOWN', matched: [] }

  const yes = matchAll(key, YES_WORDS)
  const no = matchAll(key, NO_WORDS)
  const repeat = matchAll(key, REPEAT_WORDS)
  const tokens = key.split(' ')

  const hasNumber = /\d/.test(key) || /\b(?:tha|thi)\b|था|थी/u.test(key)
  const contentTokens = tokens.filter(
    (token) => !LEXICON_WORDS.has(token) && !NEUTRAL_WORDS.has(token) && !/^\d+$/.test(token),
  )
  const hasContent = hasNumber || contentTokens.length > 0

  if (repeat.length > 0 && !hasNumber) return { kind: 'REPEAT', matched: repeat }

  if (yes.length > 0 && no.length > 0) {
    return hasContent
      ? { kind: 'CORRECT', matched: [...no, ...yes] }
      : { kind: 'UNKNOWN', matched: [...yes, ...no] }
  }

  if (no.length > 0) {
    return hasContent ? { kind: 'CORRECT', matched: no } : { kind: 'CANCEL', matched: no }
  }

  if (yes.length > 0) {
    if (hasNumber) return { kind: 'CORRECT', matched: yes }
    if (tokens.length <= 6) return { kind: 'CONFIRM', matched: yes }
    return { kind: 'UNKNOWN', matched: yes }
  }

  return { kind: 'UNKNOWN', matched: [] }
}

// ---------------------------------------------------------------------------
// Reply timeout
// ---------------------------------------------------------------------------

export interface ReplyTimeoutOptions {
  /** Silence allowed before the prompt is repeated / dropped (default 12s). */
  timeoutMs?: number
  /** How many times to repeat the prompt before giving up (default 1). */
  maxRepeats?: number
  onRepeat: (repeatNumber: number) => void
  /** Called when the user never answered. The pending entry must be dropped - never saved. */
  onExpire: () => void
}

export interface ReplyTimeout {
  start(): void
  cancel(): void
  /** Clears the repeat counter (call when a brand-new prompt is issued). */
  reset(): void
}

export function createReplyTimeout(options: ReplyTimeoutOptions): ReplyTimeout {
  const timeoutMs = options.timeoutMs ?? 12000
  const maxRepeats = options.maxRepeats ?? 1
  let timer: ReturnType<typeof setTimeout> | null = null
  let repeats = 0

  const clear = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  const arm = () => {
    clear()
    timer = setTimeout(() => {
      timer = null
      if (repeats < maxRepeats) {
        repeats += 1
        options.onRepeat(repeats)
        arm()
      } else {
        options.onExpire()
      }
    }, timeoutMs)
  }

  return {
    start: arm,
    cancel: clear,
    reset() {
      clear()
      repeats = 0
    },
  }
}
