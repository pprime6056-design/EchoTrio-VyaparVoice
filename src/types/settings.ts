export type VoiceLanguageId = 'en' | 'hi' | 'hinglish' | 'kn'

export interface LanguageOption {
  id: VoiceLanguageId
  label: string
  nativeLabel: string
  description: string
  sampleTranscript: string
  sampleReadback: string
}

export interface DemoSettingsState {
  language: VoiceLanguageId
  showInrReadback: boolean
  maskPhoneInPreview: boolean
  hideTranscriptInPreview: boolean
}

/**
 * Async service boundary for loading and updating shop demo preferences.
 * Replace `demoSettingsService` with Dinesh's Supabase/backend implementation later.
 */
export interface SettingsService {
  getSettings: () => Promise<DemoSettingsState>
  updateSettings: (
    patch: Partial<DemoSettingsState>,
  ) => Promise<DemoSettingsState>
  resetSettings: () => Promise<DemoSettingsState>
}
