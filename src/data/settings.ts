import type { DemoSettingsState, LanguageOption } from '../types/index.ts'

export const DEFAULT_DEMO_SETTINGS: DemoSettingsState = {
  language: 'en',
  showInrReadback: true,
  maskPhoneInPreview: false,
  hideTranscriptInPreview: false,
}

export const DEMO_SAMPLE_CUSTOMER = {
  name: 'Sharma Kirana Store',
  phone: '+91 98204 51212',
  amount: 14500,
} as const

export const VOICE_LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  {
    id: 'en',
    label: 'English',
    nativeLabel: 'English (India)',
    description: 'Standard Indian English business & billing phrasing.',
    sampleTranscript:
      'Add a credit sale for Sharma Kirana Store, 10 bags rice at 1,450 rupees.',
    sampleReadback: 'Draft ready: Credit Sale to Sharma Kirana Store',
  },
  {
    id: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी (Hindi)',
    description: 'Devanagari Hindi voice entry preview for daily shopkeeper billing.',
    sampleTranscript:
      'शर्मा किराना स्टोर के लिए 10 बोरी चावल 1,450 रुपये प्रति बोरी उधार लिखो।',
    sampleReadback: 'ड्राफ्ट तैयार: शर्मा किराना स्टोर को उधार बिक्री',
  },
  {
    id: 'hinglish',
    label: 'Hinglish',
    nativeLabel: 'Hinglish (Hindi + English)',
    description: 'Mixed everyday shopkeeper speech combining Hindi and English.',
    sampleTranscript:
      'Sharma Kirana Store ke liye 10 bag rice 1,450 rupees per bag credit pe likho.',
    sampleReadback: 'Draft ready: Sharma Kirana Store ko Credit Sale',
  },
  {
    id: 'kn',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ (Kannada)',
    description: 'Kannada shopkeeper voice entry preview for regional billing.',
    sampleTranscript:
      'ಶರ್ಮಾ ಕಿರಾಣಿ ಸ್ಟೋರ್‌ಗೆ 10 ಚೀಲ ಅಕ್ಕಿ 1,450 ರೂಪಾಯಿಗೆ ಕ್ರೆಡಿಟ್ ಬಿಲ್ ಸೇರಿಸಿ.',
    sampleReadback: 'ಡ್ರಾಫ್ಟ್ ಸಿದ್ಧ: ಶರ್ಮಾ ಕಿರಾಣಿ ಸ್ಟೋರ್‌ಗೆ ಕ್ರೆಡಿಟ್ ಮಾರಾಟ',
  },
] as const
