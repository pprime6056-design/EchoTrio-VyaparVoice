import type { VoiceLanguageId } from '../types/index.ts'
import { toSpeechLocale } from './languageDetection.ts'
import { VoiceError } from './voiceErrorHandler.ts'
import type { ExtractionField, VoiceExtraction } from './transactionSchema.ts'

/**
 * Everything VyaparVoice says: localized prompt builders + a SpeechSynthesis speaker.
 *
 * NOTE: Hindi and Kannada wording is written for clarity and short TTS output, but should be
 * reviewed by a native speaker before release (see roadmap Unit 14.2 speech corpus).
 */

type Texts<T = string> = Record<VoiceLanguageId, T>

function pick<T>(language: VoiceLanguageId, texts: Texts<T>): T {
  return texts[language]
}

// ---------------------------------------------------------------------------
// Number / date formatting for speech
// ---------------------------------------------------------------------------

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen',
]
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

function belowHundred(n: number): string {
  if (n < 20) return ONES[n]
  const tens = TENS[Math.floor(n / 10)]
  const unit = n % 10
  return unit === 0 ? tens : `${tens} ${ONES[unit]}`
}

function belowThousand(n: number): string {
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  const parts: string[] = []
  if (hundreds > 0) parts.push(`${ONES[hundreds]} hundred`)
  if (rest > 0) parts.push(belowHundred(rest))
  return parts.join(' ')
}

/** Indian-system English words: crore / lakh / thousand. */
export function amountToEnglishWords(amount: number): string {
  const rupees = Math.floor(Math.abs(amount))
  const paise = Math.round((Math.abs(amount) - rupees) * 100)
  if (rupees === 0 && paise === 0) return 'zero'

  let remaining = rupees
  const parts: string[] = []
  const crore = Math.floor(remaining / 10000000)
  remaining %= 10000000
  const lakh = Math.floor(remaining / 100000)
  remaining %= 100000
  const thousand = Math.floor(remaining / 1000)
  remaining %= 1000

  if (crore > 0) parts.push(`${belowHundred(crore)} crore`)
  if (lakh > 0) parts.push(`${belowHundred(lakh)} lakh`)
  if (thousand > 0) parts.push(`${belowHundred(thousand)} thousand`)
  if (remaining > 0) parts.push(belowThousand(remaining))

  let words = parts.join(' ')
  if (paise > 0) words = `${words ? `${words} and ` : ''}${belowHundred(paise)} paise`
  return words
}

function plainNumber(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2)
}

/** Spoken amount incl. currency word. English uses words when `inWords` (high-value/risky amounts). */
export function formatAmountSpoken(
  amount: number,
  language: VoiceLanguageId,
  options: { inWords?: boolean } = {},
): string {
  const digits = plainNumber(amount)
  if (language === 'en') {
    return options.inWords
      ? `${amountToEnglishWords(amount)} rupees, that is ${digits}`
      : `${digits} rupees`
  }
  return pick(language, {
    en: `${digits} rupees`,
    hi: `${digits} रुपये`,
    hinglish: `${digits} rupaye`,
    kn: `${digits} ರೂಪಾಯಿ`,
  })
}

const MONTHS: Texts<readonly string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  hinglish: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  kn: ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'],
}

export function formatDateSpoken(isoDate: string, language: VoiceLanguageId): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate
  const month = MONTHS[language][Number(match[2]) - 1] ?? match[2]
  return `${Number(match[3])} ${month} ${match[1]}`
}

// ---------------------------------------------------------------------------
// Confirmation
// ---------------------------------------------------------------------------

const YES_NO_SUFFIX: Texts = {
  en: 'Say yes to confirm, or no to cancel.',
  hi: 'पुष्टि के लिए हाँ बोलें, रद्द करने के लिए नहीं।',
  hinglish: 'Confirm ke liye haan bolein, cancel ke liye nahi.',
  kn: 'ದೃಢೀಕರಿಸಲು ಹೌದು, ರದ್ದುಮಾಡಲು ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
}

const CHECK_CAREFULLY: Texts = {
  en: 'Please check carefully.',
  hi: 'कृपया ध्यान से जाँचें।',
  hinglish: 'Kripya dhyan se check karein.',
  kn: 'ದಯವಿಟ್ಟು ಎಚ್ಚರಿಕೆಯಿಂದ ಪರಿಶೀಲಿಸಿ.',
}

export interface ConfirmationPromptOptions {
  /** Read the amount in words and add a "check carefully" lead-in (high-value / medium confidence). */
  explicit?: boolean
  duplicateWarning?: boolean
}

export function buildConfirmationPrompt(
  extraction: VoiceExtraction,
  language: VoiceLanguageId,
  options: ConfirmationPromptOptions = {},
): string {
  const name = extraction.customer_name ?? ''
  const amount =
    extraction.amount === null
      ? ''
      : formatAmountSpoken(extraction.amount, language, { inWords: options.explicit })
  const due = extraction.due_date ? formatDateSpoken(extraction.due_date, language) : null
  const description = extraction.description

  let core: string
  switch (extraction.intent) {
    case 'CREDIT':
      core = pick(language, {
        en: `Add ${amount} credit for ${name}${due ? `, due ${due}` : ''}.`,
        hi: `${name} के नाम ${amount} उधार जोड़ूँ${due ? `, देय तिथि ${due}` : ''}?`,
        hinglish: `${name} ke naam ${amount} udhaar jodun${due ? `, due date ${due}` : ''}?`,
        kn: `${name} ಅವರ ಹೆಸರಿಗೆ ${amount} ಸಾಲ ಸೇರಿಸಲೇ${due ? `, ಕೊನೆಯ ದಿನಾಂಕ ${due}` : ''}?`,
      })
      break
    case 'PAYMENT':
      core = pick(language, {
        en: `Record ${amount} received from ${name}.`,
        hi: `${name} से ${amount} मिले, यह दर्ज करूँ?`,
        hinglish: `${name} se ${amount} mile, ye record karun?`,
        kn: `${name} ಅವರಿಂದ ${amount} ಬಂದಿದೆ ಎಂದು ದಾಖಲಿಸಲೇ?`,
      })
      break
    case 'SALE':
      core = pick(language, {
        en: `Record a sale of ${amount}${name ? ` to ${name}` : ''}.`,
        hi: `${amount} की बिक्री${name ? ` (${name})` : ''} दर्ज करूँ?`,
        hinglish: `${amount} ki sale${name ? ` (${name})` : ''} record karun?`,
        kn: `${amount} ಮಾರಾಟ${name ? ` (${name})` : ''} ದಾಖಲಿಸಲೇ?`,
      })
      break
    case 'EXPENSE':
      core = pick(language, {
        en: `Record an expense of ${amount}${description ? ` for ${description}` : ''}.`,
        hi: `${amount} का खर्चा${description ? ` (${description})` : ''} दर्ज करूँ?`,
        hinglish: `${amount} ka kharcha${description ? ` (${description})` : ''} record karun?`,
        kn: `${amount} ಖರ್ಚು${description ? ` (${description})` : ''} ದಾಖಲಿಸಲೇ?`,
      })
      break
    case 'REMINDER':
      core = pick(language, {
        en: `Set a reminder about ${name}${due ? ` on ${due}` : ''}.`,
        hi: `${name} के बारे में${due ? ` ${due} को` : ''} याद दिलाना सेट करूँ?`,
        hinglish: `${name} ke baare mein${due ? ` ${due} ko` : ''} reminder set karun?`,
        kn: `${name} ಬಗ್ಗೆ${due ? ` ${due} ರಂದು` : ''} ರಿಮೈಂಡರ್ ಹೊಂದಿಸಲೇ?`,
      })
      break
    default:
      core = pick(language, {
        en: 'Please confirm this entry.',
        hi: 'कृपया इस एंट्री की पुष्टि करें।',
        hinglish: 'Kripya is entry ko confirm karein.',
        kn: 'ದಯವಿಟ್ಟು ಈ ಎಂಟ್ರಿಯನ್ನು ದೃಢೀಕರಿಸಿ.',
      })
  }

  const parts: string[] = []
  if (options.duplicateWarning) parts.push(duplicateWarning(language))
  if (options.explicit) parts.push(CHECK_CAREFULLY[language])
  parts.push(core, YES_NO_SUFFIX[language])
  return parts.join(' ')
}

export function duplicateWarning(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'A very similar entry was saved a moment ago.',
    hi: 'ऐसी ही एक एंट्री अभी-अभी सेव हुई थी।',
    hinglish: 'Aisi hi ek entry abhi-abhi save hui thi.',
    kn: 'ಇದೇ ರೀತಿಯ ಎಂಟ್ರಿ ಈಗಷ್ಟೇ ಉಳಿಸಲಾಗಿದೆ.',
  })
}

export function savedMessage(
  extraction: VoiceExtraction,
  language: VoiceLanguageId,
  customerBalance?: number | null,
): string {
  const base = pick(language, {
    en: 'Saved.',
    hi: 'सेव हो गया।',
    hinglish: 'Save ho gaya.',
    kn: 'ಉಳಿಸಲಾಗಿದೆ.',
  })
  if (customerBalance === null || customerBalance === undefined || !extraction.customer_name) {
    return base
  }
  const balance = formatAmountSpoken(customerBalance, language)
  const name = extraction.customer_name
  const tail = pick(language, {
    en: `${name} now owes ${balance}.`,
    hi: `${name} का अब ${balance} बाकी है।`,
    hinglish: `${name} ka ab ${balance} baaki hai.`,
    kn: `${name} ಅವರ ಬಾಕಿ ಈಗ ${balance}.`,
  })
  return `${base} ${tail}`
}

export function savedOfflineMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'You are offline. The confirmed entry is queued and will be saved when you are back online.',
    hi: 'आप ऑफ़लाइन हैं। पुष्टि की गई एंट्री कतार में है और इंटरनेट आने पर सेव होगी।',
    hinglish: 'Aap offline hain. Confirm ki hui entry queue mein hai aur internet aane par save hogi.',
    kn: 'ನೀವು ಆಫ್‌ಲೈನ್ ಇದ್ದೀರಿ. ದೃಢೀಕರಿಸಿದ ಎಂಟ್ರಿ ಸರದಿಯಲ್ಲಿದೆ, ಇಂಟರ್ನೆಟ್ ಬಂದಾಗ ಉಳಿಸಲಾಗುತ್ತದೆ.',
  })
}

export function cancelledMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'Cancelled. Nothing was saved.',
    hi: 'रद्द किया गया। कुछ सेव नहीं हुआ।',
    hinglish: 'Cancel kiya gaya. Kuch save nahi hua.',
    kn: 'ರದ್ದುಪಡಿಸಲಾಗಿದೆ. ಏನನ್ನೂ ಉಳಿಸಿಲ್ಲ.',
  })
}

export function timeoutRepeatMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'I did not hear a reply. Please answer yes or no.',
    hi: 'जवाब नहीं सुनाई दिया। कृपया हाँ या नहीं बोलें।',
    hinglish: 'Jawab sunai nahi diya. Kripya haan ya nahi bolein.',
    kn: 'ಉತ್ತರ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.',
  })
}

export function timeoutDroppedMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'No reply, so nothing was saved.',
    hi: 'कोई जवाब नहीं मिला, इसलिए कुछ सेव नहीं किया।',
    hinglish: 'Koi jawab nahi mila, isliye kuch save nahi kiya.',
    kn: 'ಉತ್ತರ ಬರಲಿಲ್ಲ, ಆದ್ದರಿಂದ ಏನನ್ನೂ ಉಳಿಸಿಲ್ಲ.',
  })
}

export function notUnderstoodMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'Sorry, I did not understand. Please say it again.',
    hi: 'माफ़ कीजिए, समझ नहीं आया। कृपया फिर से बोलें।',
    hinglish: 'Maaf kijiye, samajh nahi aaya. Kripya phir se bolein.',
    kn: 'ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
  })
}

// ---------------------------------------------------------------------------
// Clarification
// ---------------------------------------------------------------------------

export type ClarificationKind =
  | 'missing_amount'
  | 'missing_customer'
  | 'missing_due_date'
  | 'ambiguous_amount'
  | 'ambiguous_customer'
  | 'unknown_customer'
  | 'low_confidence'

export function buildClarificationPrompt(
  kind: ClarificationKind,
  language: VoiceLanguageId,
  context: { names?: readonly string[]; spokenName?: string | null } = {},
): string {
  const names = (context.names ?? []).slice(0, 3)
  const spoken = context.spokenName ?? ''

  switch (kind) {
    case 'missing_amount':
      return pick(language, {
        en: 'What is the amount?',
        hi: 'रकम कितनी है?',
        hinglish: 'Amount kitna hai?',
        kn: 'ಮೊತ್ತ ಎಷ್ಟು?',
      })
    case 'ambiguous_amount':
      return pick(language, {
        en: 'I heard more than one amount. Please say only the total amount.',
        hi: 'एक से ज़्यादा रकम सुनाई दी। कृपया सिर्फ़ कुल रकम बोलें।',
        hinglish: 'Ek se zyada amount sunai diye. Kripya sirf total amount bolein.',
        kn: 'ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಮೊತ್ತ ಕೇಳಿಸಿತು. ದಯವಿಟ್ಟು ಒಟ್ಟು ಮೊತ್ತ ಮಾತ್ರ ಹೇಳಿ.',
      })
    case 'missing_customer':
      return pick(language, {
        en: 'Which customer is this for?',
        hi: 'यह किस ग्राहक के लिए है?',
        hinglish: 'Ye kis customer ke liye hai?',
        kn: 'ಇದು ಯಾವ ಗ್ರಾಹಕರಿಗೆ?',
      })
    case 'missing_due_date':
      return pick(language, {
        en: 'On which date should I remind you?',
        hi: 'किस तारीख को याद दिलाऊँ?',
        hinglish: 'Kis date ko yaad dilaun?',
        kn: 'ಯಾವ ದಿನಾಂಕದಂದು ನೆನಪಿಸಲಿ?',
      })
    case 'ambiguous_customer': {
      const list = names.join(', ')
      return pick(language, {
        en: `I found more than one match: ${list}. Which one?`,
        hi: `एक से ज़्यादा नाम मिले: ${list}। कौन सा?`,
        hinglish: `Ek se zyada naam mile: ${list}. Kaun sa?`,
        kn: `ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಹೆಸರುಗಳು ಸಿಕ್ಕಿವೆ: ${list}. ಯಾವುದು?`,
      })
    }
    case 'unknown_customer':
      return pick(language, {
        en: `I could not find ${spoken} in your customers. Say the customer name again, or add them in Customers first.`,
        hi: `आपके ग्राहकों में ${spoken} नहीं मिला। नाम फिर से बोलें, या पहले ग्राहक जोड़ें।`,
        hinglish: `Aapke customers mein ${spoken} nahi mila. Naam phir se bolein, ya pehle Customers mein add karein.`,
        kn: `ನಿಮ್ಮ ಗ್ರಾಹಕರಲ್ಲಿ ${spoken} ಸಿಗಲಿಲ್ಲ. ಹೆಸರನ್ನು ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಮೊದಲು ಗ್ರಾಹಕರನ್ನು ಸೇರಿಸಿ.`,
      })
    case 'low_confidence':
    default:
      return pick(language, {
        en: 'I did not catch that clearly. Please say it again.',
        hi: 'यह साफ़ सुनाई नहीं दिया। कृपया फिर से बोलें।',
        hinglish: 'Ye saaf sunai nahi diya. Kripya phir se bolein.',
        kn: 'ಇದು ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
      })
  }
}

export function fieldToClarificationKind(field: ExtractionField): ClarificationKind {
  switch (field) {
    case 'amount':
      return 'missing_amount'
    case 'customer_name':
      return 'missing_customer'
    case 'due_date':
      return 'missing_due_date'
    default:
      return 'low_confidence'
  }
}

// ---------------------------------------------------------------------------
// Corrections, undo, queries, listening mode
// ---------------------------------------------------------------------------

export function correctionNotUnderstoodMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'I could not tell what to change. Say for example: no, 600.',
    hi: 'समझ नहीं आया क्या बदलना है। जैसे बोलें: नहीं, 600।',
    hinglish: 'Samajh nahi aaya kya badalna hai. Jaise bolein: nahi, 600.',
    kn: 'ಏನನ್ನು ಬದಲಿಸಬೇಕೆಂದು ಅರ್ಥವಾಗಲಿಲ್ಲ. ಉದಾಹರಣೆಗೆ: ಇಲ್ಲ, 600.',
  })
}

export function nothingToCorrectMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'There is no pending entry to correct. To remove a saved entry, say undo last entry.',
    hi: 'सुधारने के लिए कोई एंट्री नहीं है। सेव हुई एंट्री हटाने के लिए बोलें: आखिरी एंट्री हटा दो।',
    hinglish: 'Sudharne ke liye koi entry nahi hai. Saved entry hatane ke liye bolein: last entry hata do.',
    kn: 'ಸರಿಪಡಿಸಲು ಯಾವುದೇ ಎಂಟ್ರಿ ಇಲ್ಲ. ಉಳಿಸಿದ ಎಂಟ್ರಿ ತೆಗೆಯಲು ಹೇಳಿ: ಕೊನೆಯ ಎಂಟ್ರಿ ಅಳಿಸಿ.',
  })
}

export function undoConfirmPrompt(
  entry: { intent: string; customer_name: string | null; amount: number },
  language: VoiceLanguageId,
): string {
  const amount = formatAmountSpoken(entry.amount, language)
  const name = entry.customer_name ?? ''
  const label = pick(language, {
    en: `${entry.intent.toLowerCase()} entry${name ? ` for ${name}` : ''} of ${amount}`,
    hi: `${name ? `${name} की ` : ''}${amount} की ${entry.intent} एंट्री`,
    hinglish: `${name ? `${name} ki ` : ''}${amount} ki ${entry.intent} entry`,
    kn: `${name ? `${name} ಅವರ ` : ''}${amount} ${entry.intent} ಎಂಟ್ರಿ`,
  })
  return pick(language, {
    en: `Reverse the ${label}? The original stays in history. ${YES_NO_SUFFIX.en}`,
    hi: `${label} रिवर्स करूँ? पुरानी एंट्री इतिहास में रहेगी। ${YES_NO_SUFFIX.hi}`,
    hinglish: `${label} reverse karun? Original entry history mein rahegi. ${YES_NO_SUFFIX.hinglish}`,
    kn: `${label} ಹಿಂತಿರುಗಿಸಲೇ? ಮೂಲ ಎಂಟ್ರಿ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ${YES_NO_SUFFIX.kn}`,
  })
}

export function undoDoneMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'Done. The entry was reversed.',
    hi: 'हो गया। एंट्री रिवर्स कर दी गई।',
    hinglish: 'Ho gaya. Entry reverse kar di gayi.',
    kn: 'ಆಯಿತು. ಎಂಟ್ರಿಯನ್ನು ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ.',
  })
}

export function nothingToUndoMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'I could not find a recent entry to undo.',
    hi: 'हटाने के लिए कोई हाल की एंट्री नहीं मिली।',
    hinglish: 'Undo karne ke liye koi recent entry nahi mili.',
    kn: 'ಹಿಂತಿರುಗಿಸಲು ಇತ್ತೀಚಿನ ಎಂಟ್ರಿ ಸಿಗಲಿಲ್ಲ.',
  })
}

export function undoAmbiguousPrompt(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'There are several recent entries. Say the customer name, or say last entry.',
    hi: 'कई हाल की एंट्री हैं। ग्राहक का नाम बोलें, या बोलें आखिरी एंट्री।',
    hinglish: 'Kai recent entries hain. Customer ka naam bolein, ya bolein last entry.',
    kn: 'ಹಲವು ಇತ್ತೀಚಿನ ಎಂಟ್ರಿಗಳಿವೆ. ಗ್ರಾಹಕರ ಹೆಸರು ಹೇಳಿ, ಅಥವಾ ಕೊನೆಯ ಎಂಟ್ರಿ ಎನ್ನಿ.',
  })
}

export function reminderSavedMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'Reminder set.',
    hi: 'याद दिलाना सेट हो गया।',
    hinglish: 'Reminder set ho gaya.',
    kn: 'ರಿಮೈಂಡರ್ ಹೊಂದಿಸಲಾಗಿದೆ.',
  })
}

export function reminderUnavailableMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'Reminders are not available yet.',
    hi: 'याद दिलाना अभी उपलब्ध नहीं है।',
    hinglish: 'Reminders abhi available nahi hain.',
    kn: 'ರಿಮೈಂಡರ್‌ಗಳು ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ.',
  })
}

export function queryUnavailableMessage(language: VoiceLanguageId): string {
  return pick(language, {
    en: 'I could not get that figure right now, so I will not guess. Please try again.',
    hi: 'अभी यह आँकड़ा नहीं मिल सका, इसलिए मैं अंदाज़ा नहीं लगाऊँगा। कृपया दोबारा कोशिश करें।',
    hinglish: 'Abhi ye figure nahi mil saka, isliye main andaza nahi lagaunga. Kripya dobara try karein.',
    kn: 'ಈಗ ಆ ಅಂಕಿ ಸಿಗಲಿಲ್ಲ, ಆದ್ದರಿಂದ ಊಹಿಸುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  })
}

export function listeningStatusMessage(
  status: 'started' | 'paused' | 'resumed' | 'stopped',
  language: VoiceLanguageId,
): string {
  const table: Record<typeof status, Texts> = {
    started: {
      en: 'Listening. Say an entry, like: Ramesh ko 500 udhaar likh do.',
      hi: 'सुन रहा हूँ। एंट्री बोलें, जैसे: रमेश को 500 उधार लिख दो।',
      hinglish: 'Sun raha hoon. Entry bolein, jaise: Ramesh ko 500 udhaar likh do.',
      kn: 'ಆಲಿಸುತ್ತಿದ್ದೇನೆ. ಎಂಟ್ರಿ ಹೇಳಿ.',
    },
    paused: {
      en: 'Listening paused.',
      hi: 'सुनना रोका गया।',
      hinglish: 'Listening pause ki gayi.',
      kn: 'ಆಲಿಸುವುದನ್ನು ನಿಲ್ಲಿಸಲಾಗಿದೆ.',
    },
    resumed: {
      en: 'Listening again.',
      hi: 'फिर से सुन रहा हूँ।',
      hinglish: 'Phir se sun raha hoon.',
      kn: 'ಮತ್ತೆ ಆಲಿಸುತ್ತಿದ್ದೇನೆ.',
    },
    stopped: {
      en: 'Listening stopped.',
      hi: 'सुनना बंद किया गया।',
      hinglish: 'Listening band ki gayi.',
      kn: 'ಆಲಿಸುವುದನ್ನು ಮುಗಿಸಲಾಗಿದೆ.',
    },
  }
  return table[status][language]
}

// ---------------------------------------------------------------------------
// Speech synthesis
// ---------------------------------------------------------------------------

export interface VoiceSpeaker {
  readonly isSupported: boolean
  speak(text: string, language: VoiceLanguageId): Promise<void>
  cancel(): void
  isSpeaking(): boolean
}

export interface VoiceSpeakerOptions {
  rate?: number
  pitch?: number
  volume?: number
  /** Called when speaking starts/ends - use it to pause the recognizer so it does not hear itself. */
  onSpeakingChange?: (speaking: boolean) => void
}

export function isSpeechSynthesisAvailable(): boolean {
  return typeof globalThis !== 'undefined' && 'speechSynthesis' in globalThis
}

function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const existing = synth.getVoices()
  if (existing.length > 0) return Promise.resolve(existing)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(synth.getVoices()), 800)
    synth.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(timer)
        resolve(synth.getVoices())
      },
      { once: true },
    )
  })
}

function selectVoice(
  voices: readonly SpeechSynthesisVoice[],
  locale: string,
): SpeechSynthesisVoice | null {
  const lower = locale.toLowerCase()
  const prefix = lower.split('-')[0]
  return (
    voices.find((voice) => voice.lang.toLowerCase() === lower) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(`${prefix}-`)) ??
    null
  )
}

/** Browser SpeechSynthesis speaker. Unsupported environments degrade to a no-op (UI still shows text). */
export function createSpeaker(options: VoiceSpeakerOptions = {}): VoiceSpeaker {
  const supported = isSpeechSynthesisAvailable()
  let speaking = false

  const setSpeaking = (value: boolean) => {
    if (speaking === value) return
    speaking = value
    options.onSpeakingChange?.(value)
  }

  return {
    isSupported: supported,

    async speak(text, language) {
      if (!supported || text.trim().length === 0) return
      const synth = (globalThis as unknown as { speechSynthesis: SpeechSynthesis }).speechSynthesis
      synth.cancel()

      const locale = toSpeechLocale(language)
      const voices = await loadVoices(synth)
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = locale
      utterance.rate = options.rate ?? 0.95
      utterance.pitch = options.pitch ?? 1
      utterance.volume = options.volume ?? 1
      const voice = selectVoice(voices, locale)
      if (voice) utterance.voice = voice

      await new Promise<void>((resolve, reject) => {
        // Safety net: some browsers never fire `end` if the tab is backgrounded.
        const safety = setTimeout(
          () => {
            setSpeaking(false)
            resolve()
          },
          Math.max(8000, text.length * 120),
        )
        utterance.onstart = () => setSpeaking(true)
        utterance.onend = () => {
          clearTimeout(safety)
          setSpeaking(false)
          resolve()
        }
        utterance.onerror = (event) => {
          clearTimeout(safety)
          setSpeaking(false)
          if (event.error === 'canceled' || event.error === 'interrupted') {
            resolve()
          } else {
            reject(new VoiceError('TTS_FAILED', `Speech synthesis failed: ${event.error}`))
          }
        }
        synth.speak(utterance)
      })
    },

    cancel() {
      if (!supported) return
      ;(globalThis as unknown as { speechSynthesis: SpeechSynthesis }).speechSynthesis.cancel()
      setSpeaking(false)
    },

    isSpeaking() {
      return speaking
    },
  }
}
