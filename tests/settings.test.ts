import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_DEMO_SETTINGS,
  VOICE_LANGUAGE_OPTIONS,
} from '../src/data/settings.ts'
import {
  areDemoSettingsDefault,
  formatDemoPreviewPhone,
  getLanguageOption,
} from '../src/services/settings.ts'
import { createDemoSettingsService } from '../src/services/settingsService.ts'

test('VOICE_LANGUAGE_OPTIONS includes English, Hindi, Hinglish, and Kannada', () => {
  const labels = VOICE_LANGUAGE_OPTIONS.map((option) => option.label)
  assert.deepEqual(labels, ['English', 'Hindi', 'Hinglish', 'Kannada'])

  for (const option of VOICE_LANGUAGE_OPTIONS) {
    assert.ok(option.sampleTranscript.trim().length > 0)
    assert.ok(option.sampleReadback.trim().length > 0)
    assert.equal(getLanguageOption(option.id).id, option.id)
  }
})

test('formatDemoPreviewPhone masks middle digits only when enabled', () => {
  assert.equal(
    formatDemoPreviewPhone('+91 98204 51212', false),
    '+91 98204 51212',
  )
  assert.equal(
    formatDemoPreviewPhone('+91 98204 51212', true),
    '+91 98204 •••12',
  )
})

test('areDemoSettingsDefault detects changes and default state accurately', () => {
  assert.equal(areDemoSettingsDefault(DEFAULT_DEMO_SETTINGS), true)

  assert.equal(
    areDemoSettingsDefault({
      ...DEFAULT_DEMO_SETTINGS,
      language: 'kn',
    }),
    false,
  )

  assert.equal(
    areDemoSettingsDefault({
      ...DEFAULT_DEMO_SETTINGS,
      maskPhoneInPreview: true,
    }),
    false,
  )
})

test('demo SettingsService loads, updates, resets, and defensively clones state', async () => {
  const service = createDemoSettingsService({ latencyMs: 0 })

  const initial = await service.getSettings()
  assert.deepEqual(initial, DEFAULT_DEMO_SETTINGS)

  // Mutating returned object must not affect service state
  initial.language = 'hi'
  initial.maskPhoneInPreview = true

  const reloaded = await service.getSettings()
  assert.deepEqual(reloaded, DEFAULT_DEMO_SETTINGS)

  const updated = await service.updateSettings({
    language: 'kn',
    maskPhoneInPreview: true,
  })
  assert.equal(updated.language, 'kn')
  assert.equal(updated.maskPhoneInPreview, true)
  assert.equal(updated.showInrReadback, true)

  // Mutating updated return value must not affect stored state
  updated.hideTranscriptInPreview = true
  const persistedInMemory = await service.getSettings()
  assert.equal(persistedInMemory.hideTranscriptInPreview, false)
  assert.equal(persistedInMemory.language, 'kn')

  const reset = await service.resetSettings()
  assert.deepEqual(reset, DEFAULT_DEMO_SETTINGS)

  // A fresh service instance (simulating full browser reload) starts at defaults
  const freshService = createDemoSettingsService({ latencyMs: 0 })
  assert.deepEqual(await freshService.getSettings(), DEFAULT_DEMO_SETTINGS)
})
