import { DEFAULT_DEMO_SETTINGS } from '../data/settings.ts'
import type { DemoSettingsState, SettingsService } from '../types/index.ts'

export interface DemoSettingsServiceOptions {
  latencyMs?: number
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/**
 * Creates an in-memory demo implementation of `SettingsService`.
 * Preferences reset to `DEFAULT_DEMO_SETTINGS` on full browser reload.
 */
export function createDemoSettingsService(
  options: DemoSettingsServiceOptions = {},
): SettingsService {
  const latencyMs = options.latencyMs ?? 140
  let settingsStore: DemoSettingsState = { ...DEFAULT_DEMO_SETTINGS }

  return {
    async getSettings(): Promise<DemoSettingsState> {
      await delay(latencyMs)
      return { ...settingsStore }
    },

    async updateSettings(
      patch: Partial<DemoSettingsState>,
    ): Promise<DemoSettingsState> {
      await delay(Math.min(latencyMs, 90))
      settingsStore = {
        ...settingsStore,
        ...patch,
      }
      return { ...settingsStore }
    },

    async resetSettings(): Promise<DemoSettingsState> {
      await delay(Math.min(latencyMs, 90))
      settingsStore = { ...DEFAULT_DEMO_SETTINGS }
      return { ...settingsStore }
    },
  }
}

export const demoSettingsService: SettingsService = createDemoSettingsService()
