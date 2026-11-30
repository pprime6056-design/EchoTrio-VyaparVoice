/**
 * Transcript normalization + noise/unrelated-speech filtering, and audio-level
 * silence detection. Pure functions with no browser dependencies, so they are unit-testable.
 */

const DEVANAGARI_DIGITS = '०१२३४५६७८९'
const KANNADA_DIGITS = '೦೧೨೩೪೫೬೭೮೯'
const INDIC_CHAR_RE = /[\u0900-\u097F\u0C80-\u0CFF]/

/** Converts Devanagari and Kannada digits to ASCII digits. */
export function normalizeDigits(text: string): string {
  let out = ''
  for (const ch of text) {
    const dev = DEVANAGARI_DIGITS.indexOf(ch)
    if (dev >= 0) {
      out += String(dev)
      continue
    }
    const kan = KANNADA_DIGITS.indexOf(ch)
    if (kan >= 0) {
      out += String(kan)
      continue
    }
    out += ch
  }
  return out
}

/**
 * Canonical transcript form used by every other module:
 * NFC, zero-width joiners removed, ASCII digits, Indian digit grouping removed
 * ("1,28,450" -> "128450"), straight quotes, single spaces.
 */
export function normalizeTranscript(text: string): string {
  let out = text.normalize('NFC')
  out = out.replace(/(?:\u200b|\u200c|\u200d|\ufeff)/g, '')
  out = normalizeDigits(out)
  out = out.replace(/\b\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\b/g, (match) => match.replaceAll(',', ''))
  out = out.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'")
  return out.replace(/\s+/g, ' ').trim()
}

/** Lowercased, punctuation-free key for lexicon matching. */
export function toMatchKey(text: string): string {
  return normalizeTranscript(text)
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Matches a lexicon keyword inside a match key.
 *  - Latin keywords match whole words (a trailing `*` makes the last word a prefix match).
 *  - Devanagari/Kannada keywords match as substrings, because Kannada in particular
 *    attaches suffixes to words.
 */
export function containsKeyword(matchKey: string, keyword: string): boolean {
  if (INDIC_CHAR_RE.test(keyword)) {
    return matchKey.includes(keyword)
  }
  const isPrefix = keyword.endsWith('*')
  const base = isPrefix ? keyword.slice(0, -1) : keyword
  const padded = ` ${matchKey} `
  return isPrefix ? padded.includes(` ${base}`) : padded.includes(` ${base} `)
}

// ---------------------------------------------------------------------------
// Fillers and repetition
// ---------------------------------------------------------------------------

const FILLER_WORDS = new Set([
  'um',
  'umm',
  'uh',
  'uhh',
  'hmm',
  'hmmm',
  'er',
  'erm',
  'arey',
  'arre',
  'achha',
  'accha',
  'acha',
  'matlab',
  'basically',
  'yaar',
  'bhai',
  'bhaiya',
  'ji',
  'sahab',
  'अच्छा',
  'मतलब',
  'यार',
  'भाई',
  'जी',
  'हम्म',
])

function stripToLetters(token: string): string {
  return token.toLowerCase().replace(/[^\p{L}\p{M}]/gu, '')
}

export function isFillerWord(token: string): boolean {
  return FILLER_WORDS.has(stripToLetters(token))
}

/** Removes conversational fillers ("umm", "achha", "bhai", "ji") before parsing. */
export function stripFillers(text: string): string {
  return text
    .split(' ')
    .filter((token) => token.length > 0 && !isFillerWord(token))
    .join(' ')
}

/** Collapses immediately repeated words produced by stuttering/STT ("500 500", "Ramesh Ramesh"). */
export function collapseRepeatedWords(text: string): string {
  const out: string[] = []
  for (const token of text.split(' ')) {
    const previous = out[out.length - 1]
    if (previous !== undefined && previous.toLowerCase() === token.toLowerCase()) continue
    out.push(token)
  }
  return out.join(' ')
}

/** Normalize -> strip fillers -> collapse repeats. The text all parsers should consume. */
export function cleanTranscriptForParsing(text: string): string {
  return collapseRepeatedWords(stripFillers(normalizeTranscript(text)))
}

// ---------------------------------------------------------------------------
// Noise / unrelated speech
// ---------------------------------------------------------------------------

export type NoiseReason =
  | 'empty'
  | 'too_short'
  | 'filler_only'
  | 'non_linguistic'
  | 'repetitive'

export interface NoiseAssessment {
  isNoise: boolean
  reason: NoiseReason | null
}

export function assessTranscriptNoise(text: string): NoiseAssessment {
  const normalized = normalizeTranscript(text)
  if (normalized.length === 0) return { isNoise: true, reason: 'empty' }

  const compact = normalized.replace(/\s/g, '')
  const meaningful = compact.match(/[\p{L}\p{M}\p{N}]/gu)?.length ?? 0
  if (meaningful < 2) return { isNoise: true, reason: 'too_short' }

  const tokens = normalized.split(' ')
  if (tokens.every((token) => isFillerWord(token))) {
    return { isNoise: true, reason: 'filler_only' }
  }

  if (meaningful / compact.length < 0.5) return { isNoise: true, reason: 'non_linguistic' }

  if (/(.)\1{5,}/u.test(compact)) return { isNoise: true, reason: 'repetitive' }
  if (tokens.length >= 5 && new Set(tokens.map((t) => t.toLowerCase())).size === 1) {
    return { isNoise: true, reason: 'repetitive' }
  }

  return { isNoise: false, reason: null }
}

export function isLikelyNoise(text: string): boolean {
  return assessTranscriptNoise(text).isNoise
}

// ---------------------------------------------------------------------------
// Audio level helpers
// ---------------------------------------------------------------------------

/** RMS (0..1) of `AnalyserNode.getByteTimeDomainData` output. */
export function rmsFromByteTimeDomain(data: Uint8Array): number {
  if (data.length === 0) return 0
  let sum = 0
  for (let i = 0; i < data.length; i += 1) {
    const normalized = (data[i] - 128) / 128
    sum += normalized * normalized
  }
  return Math.sqrt(sum / data.length)
}

/** RMS (0..1) of `AnalyserNode.getFloatTimeDomainData` output. */
export function rmsFromFloat(data: Float32Array): number {
  if (data.length === 0) return 0
  let sum = 0
  for (let i = 0; i < data.length; i += 1) {
    sum += data[i] * data[i]
  }
  return Math.sqrt(sum / data.length)
}

export interface SilenceDetectorOptions {
  /** Minimum RMS treated as speech (default 0.02). Raised automatically in noisy rooms. */
  speechThreshold?: number
  /** Continuous silence after speech before `shouldAutoStop` becomes true (default 2500ms). */
  silenceTimeoutMs?: number
  /** Speech must last this long to count as real speech, not a click (default 150ms). */
  minSpeechMs?: number
}

export interface SilenceDetectorState {
  isSpeech: boolean
  hasSpoken: boolean
  silenceMs: number
  noiseFloor: number
  shouldAutoStop: boolean
}

export interface SilenceDetector {
  update(level: number, nowMs: number): SilenceDetectorState
  reset(): void
}

/** Adaptive silence detector driven by RMS levels and caller-supplied timestamps. */
export function createSilenceDetector(options: SilenceDetectorOptions = {}): SilenceDetector {
  const baseThreshold = options.speechThreshold ?? 0.02
  const silenceTimeoutMs = options.silenceTimeoutMs ?? 2500
  const minSpeechMs = options.minSpeechMs ?? 150

  let startedAt: number | null = null
  let speechStartAt: number | null = null
  let lastSpeechAt: number | null = null
  let hasSpoken = false
  let noiseFloor = 0

  return {
    update(level, nowMs) {
      if (startedAt === null) startedAt = nowMs

      const threshold = Math.max(baseThreshold, noiseFloor * 2.5)
      const isSpeech = level >= threshold

      if (isSpeech) {
        if (speechStartAt === null) speechStartAt = nowMs
        if (nowMs - speechStartAt >= minSpeechMs) hasSpoken = true
        lastSpeechAt = nowMs
      } else {
        speechStartAt = null
        noiseFloor = noiseFloor === 0 ? level : noiseFloor * 0.95 + level * 0.05
      }

      const silenceMs = nowMs - (lastSpeechAt ?? startedAt)
      return {
        isSpeech,
        hasSpoken,
        silenceMs,
        noiseFloor,
        shouldAutoStop: hasSpoken && !isSpeech && silenceMs >= silenceTimeoutMs,
      }
    },
    reset() {
      startedAt = null
      speechStartAt = null
      lastSpeechAt = null
      hasSpoken = false
      noiseFloor = 0
    },
  }
}
