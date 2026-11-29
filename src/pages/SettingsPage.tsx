import { AlertCircle, Info, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  DemoLimitationsCard,
  LanguagePreferencesCard,
  PrivacyPreferencesCard,
} from '../components/settings'
import { Badge, Button, Card, CardContent, PageHeader } from '../components/ui'
import {
  areDemoSettingsDefault,
  demoSettingsService,
  getLanguageOption,
} from '../services'
import type {
  DemoSettingsState,
  SettingsService,
  VoiceLanguageId,
} from '../types'

export interface SettingsPageProps {
  service?: SettingsService
}

export function SettingsPage({
  service = demoSettingsService,
}: SettingsPageProps) {
  const [settings, setSettings] = useState<DemoSettingsState | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)

  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadInitialSettings = async () => {
      try {
        const loaded = await service.getSettings()
        if (cancelled) return
        setSettings(loaded)
        setLoadError(null)
      } catch (error) {
        if (cancelled) return
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load demo settings.',
        )
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadInitialSettings()

    return () => {
      cancelled = true
    }
  }, [service])

  const handleRetryLoad = async () => {
    setIsLoading(true)
    setLoadError(null)

    try {
      const loaded = await service.getSettings()
      if (!isMountedRef.current) return
      setSettings(loaded)
    } catch (error) {
      if (!isMountedRef.current) return
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load demo settings.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false)
      }
    }
  }

  const applySettingPatch = async (
    patch: Partial<DemoSettingsState>,
    successMessage: string,
  ) => {
    if (isUpdating || !settings) return

    setIsUpdating(true)
    setUpdateError(null)

    try {
      const updated = await service.updateSettings(patch)
      if (!isMountedRef.current) return
      setSettings(updated)
      setStatusNotice(successMessage)
    } catch (error) {
      if (!isMountedRef.current) return
      setStatusNotice(null)
      setUpdateError(
        error instanceof Error
          ? error.message
          : 'Unable to update demo preference. Previous settings remain active.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsUpdating(false)
      }
    }
  }

  const handleLanguageChange = (language: VoiceLanguageId) => {
    const option = getLanguageOption(language)
    void applySettingPatch(
      { language },
      `Demo language switched to ${option.label} (${option.nativeLabel}). Temporary state resets when the page reloads.`,
    )
  }

  const handleToggleInrReadback = (showInrReadback: boolean) => {
    void applySettingPatch(
      { showInrReadback },
      `Sample INR amount readback ${showInrReadback ? 'enabled' : 'disabled'} in demo preview (resets on reload).`,
    )
  }

  const handleToggleMaskPhone = (maskPhoneInPreview: boolean) => {
    void applySettingPatch(
      { maskPhoneInPreview },
      `Phone masking in demo preview ${maskPhoneInPreview ? 'enabled' : 'disabled'} (resets on reload).`,
    )
  }

  const handleToggleHideTranscript = (hideTranscriptInPreview: boolean) => {
    void applySettingPatch(
      { hideTranscriptInPreview },
      `Sample transcript preview ${hideTranscriptInPreview ? 'hidden' : 'shown'} in demo mode (resets on reload).`,
    )
  }

  const handleResetDefaults = async () => {
    if (isUpdating || !settings) return

    setIsUpdating(true)
    setUpdateError(null)

    try {
      const resetState = await service.resetSettings()
      if (!isMountedRef.current) return
      setSettings(resetState)
      setStatusNotice('Demo preferences reset to default settings.')
    } catch (error) {
      if (!isMountedRef.current) return
      setStatusNotice(null)
      setUpdateError(
        error instanceof Error
          ? error.message
          : 'Unable to reset demo preferences. Previous settings remain active.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsUpdating(false)
      }
    }
  }

  const isDefault = settings ? areDemoSettingsDefault(settings) : true

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage demo language and client-side privacy preferences for your shop workspace."
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="navy">Configuration</Badge>
            <Badge variant="amber">Demo Mode</Badge>
          </div>
        }
      />

      {updateError ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{updateError}</p>
          </div>
          <button
            type="button"
            onClick={() => setUpdateError(null)}
            aria-label="Dismiss error notice"
            className="shrink-0 cursor-pointer rounded p-1 text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {statusNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900"
        >
          <div className="flex items-start gap-2.5">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{statusNotice}</p>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            aria-label="Dismiss settings notice"
            className="shrink-0 cursor-pointer rounded p-1 text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <Loader2
                  className="h-7 w-7 animate-spin text-navy-700"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Loading settings...
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Preparing temporary demo preferences via SettingsService.
                </p>
              </CardContent>
            </Card>
          </div>
          <div className="lg:col-span-4">
            <Card className="p-6">
              <div className="animate-pulse space-y-3">
                <div className="h-4 w-36 rounded bg-surface-muted" />
                <div className="h-24 w-full rounded bg-surface-muted" />
                <div className="h-10 w-full rounded bg-surface-muted" />
              </div>
            </Card>
          </div>
        </div>
      ) : loadError ? (
        <section aria-label="Settings load error">
          <Card className="border-rose-200">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-ink-primary">
                Unable to load settings
              </h2>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                {loadError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  void handleRetryLoad()
                }}
                className="mt-4"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        </section>
      ) : settings ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <LanguagePreferencesCard
              settings={settings}
              onLanguageChange={handleLanguageChange}
              onToggleInrReadback={handleToggleInrReadback}
            />

            <PrivacyPreferencesCard
              settings={settings}
              onToggleMaskPhone={handleToggleMaskPhone}
              onToggleHideTranscript={handleToggleHideTranscript}
            />
          </div>

          <div className="lg:col-span-4">
            <DemoLimitationsCard
              settings={settings}
              isDefault={isDefault}
              isUpdating={isUpdating}
              onResetDefaults={() => {
                void handleResetDefaults()
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
