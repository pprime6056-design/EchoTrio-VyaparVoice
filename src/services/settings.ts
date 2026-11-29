import {
  DEFAULT_DEMO_SETTINGS,
  VOICE_LANGUAGE_OPTIONS,
} from '../data/settings.ts'
import type {
  DemoSettingsState,
  LanguageOption,
  VoiceLanguageId,
} from '../types/index.ts'

export function getLanguageOption(languageId: VoiceLanguageId): LanguageOption {
  return (
    VOICE_LANGUAGE_OPTIONS.find((option) => option.id === languageId) ??
    VOICE_LANGUAGE_OPTIONS[0]
  )
}

export function formatDemoPreviewPhone(
  phone: string,
  maskPhone: boolean,
): string {
  if (!maskPhone) {
    return phone
  }

  const trimmed = phone.trim()
  if (trimmed.length <= 4) {
    return '••••'
  }

  return `${trimmed.slice(0, -5)}•••${trimmed.slice(-2)}`
}

export function areDemoSettingsDefault(settings: DemoSettingsState): boolean {
  return (
    settings.language === DEFAULT_DEMO_SETTINGS.language &&
    settings.showInrReadback === DEFAULT_DEMO_SETTINGS.showInrReadback &&
    settings.maskPhoneInPreview === DEFAULT_DEMO_SETTINGS.maskPhoneInPreview &&
    settings.hideTranscriptInPreview ===
      DEFAULT_DEMO_SETTINGS.hideTranscriptInPreview
  )
}
