import type { VoiceLanguageId } from '../types/index.ts'
import { normalizeTranscript, toMatchKey } from './noiseHandler.ts'

/**
 * Lightweight language detection for the four languages VyaparVoice supports:
 * English, Hindi (Devanagari), Hinglish (romanized Hindi/English mix) and Kannada.
 *
 * It is a fast heuristic for choosing parsing lexicons and reply language - it is NOT a
 * replacement for the STT provider's own language identification.
 */

export type ScriptKind = 'devanagari' | 'kannada' | 'latin' | 'mixed' | 'unknown'

export interface LanguageDetectionResult {
  language: VoiceLanguageId
  script: ScriptKind
  /** 0..1 */
  confidence: number
}

/** Romanized-Hindi words that are (almost) never English. */
const STRONG_HINGLISH = new Set([
  'udhaar',
  'udhar',
  'udhari',
  'kharcha',
  'kharch',
  'kitna',
  'kitne',
  'kitni',
  'baaki',
  'baki',
  'hata',
  'likh',
  'likho',
  'likha',
  'dilana',
  'dila',
  'nahi',
  'nahin',
  'haan',
  'hai',
  'hain',
  'rupaye',
  'rupaiye',
  'diye',
  'hua',
  'hui',
  'hue',
  'bikri',
  'becha',
  'batao',
  'dikhao',
  'ko',
  'ne',
  'ka',
  'ki',
  'ke',
])

const WEAK_HINGLISH = new Set([
  'se',
  'tha',
  'thi',
  'de',
  'diya',
  'dena',
  'aaj',
  'kal',
  'parso',
  'paise',
  'wala',
  'wali',
  'yaad',
  'mein',
  'mai',
  'pe',
  'sau',
  'hazaar',
  'hazar',
  'paanch',
  'panch',
  'teen',
  'chaar',
  'saat',
  'aath',
  'khata',
  'jama',
  'mila',
  'mile',
  'sabka',
  'kul',
  'ek',
  'dedh',
  'dhai',
  'bhej',
  'bheja',
])

const ENGLISH_MARKERS = new Set([
  'the',
  'a',
  'an',
  'to',
  'from',
  'for',
  'on',
  'of',
  'in',
  'sold',
  'received',
  'paid',
  'credit',
  'sale',
  'bags',
  'bag',
  'rupees',
  'how',
  'much',
  'what',
  'whats',
  'is',
  'today',
  'yesterday',
  'remind',
  'reminder',
  'undo',
  'delete',
  'last',
  'entry',
  'balance',
  'outstanding',
  'total',
  'sales',
  'collection',
  'expense',
  'expenses',
  'payment',
  'please',
  'add',
  'record',
  'cash',
  'with',
  'and',
  'his',
  'her',
  'owe',
  'owes',
  'does',
  'did',
])

function countScripts(text: string): { devanagari: number; kannada: number; latin: number } {
  let devanagari = 0
  let kannada = 0
  let latin = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    if (cp >= 0x0900 && cp <= 0x097f) devanagari += 1
    else if (cp >= 0x0c80 && cp <= 0x0cff) kannada += 1
    else if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) latin += 1
  }
  return { devanagari, kannada, latin }
}

export function detectLanguage(
  text: string,
  fallback: VoiceLanguageId = 'en',
): LanguageDetectionResult {
  const normalized = normalizeTranscript(text)
  const { devanagari, kannada, latin } = countScripts(normalized)
  const total = devanagari + kannada + latin

  if (total === 0) {
    return { language: fallback, script: 'unknown', confidence: 0.3 }
  }

  if (kannada / total >= 0.4) {
    return {
      language: 'kn',
      script: latin > 0 ? 'mixed' : 'kannada',
      confidence: Math.min(1, 0.6 + 0.4 * (kannada / total)),
    }
  }

  if (devanagari / total >= 0.5) {
    const latinRatio = latin / total
    if (latinRatio >= 0.35) {
      return { language: 'hinglish', script: 'mixed', confidence: 0.65 }
    }
    return {
      language: 'hi',
      script: latin > 0 ? 'mixed' : 'devanagari',
      confidence: Math.min(1, 0.6 + 0.4 * (devanagari / total)),
    }
  }

  const tokens = toMatchKey(normalized).split(' ').filter(Boolean)
  let strong = 0
  let weak = 0
  let english = 0
  for (const token of tokens) {
    if (STRONG_HINGLISH.has(token)) strong += 1
    else if (WEAK_HINGLISH.has(token)) weak += 1
    if (ENGLISH_MARKERS.has(token)) english += 1
  }

  if (devanagari > 0) {
    return { language: 'hinglish', script: 'mixed', confidence: 0.6 }
  }

  const hinglishScore = strong * 2 + weak
  if (strong >= 1 || hinglishScore >= 2) {
    return {
      language: 'hinglish',
      script: 'latin',
      confidence: Math.min(1, 0.5 + 0.1 * hinglishScore),
    }
  }

  if (english > 0) {
    return { language: 'en', script: 'latin', confidence: Math.min(1, 0.55 + 0.1 * english) }
  }

  return { language: fallback, script: 'latin', confidence: 0.4 }
}

/** BCP-47 locale for browser SpeechRecognition / SpeechSynthesis and STT providers. */
export function toSpeechLocale(language: VoiceLanguageId): string {
  switch (language) {
    case 'hi':
    case 'hinglish':
      return 'hi-IN'
    case 'kn':
      return 'kn-IN'
    default:
      return 'en-IN'
  }
}

export function isIndicLanguage(language: VoiceLanguageId): boolean {
  return language === 'hi' || language === 'kn'
}
