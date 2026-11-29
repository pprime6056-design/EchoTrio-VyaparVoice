export interface SettingsSwitchProps {
  id: string
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function SettingsSwitch({
  id,
  label,
  description,
  checked,
  onChange,
}: SettingsSwitchProps) {
  const labelId = `${id}-label`
  const descriptionId = `${id}-description`

  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-canvas/50 p-4">
      <div className="min-w-0 space-y-1">
        <label
          id={labelId}
          htmlFor={id}
          className="block cursor-pointer text-sm font-semibold text-ink-primary"
        >
          {label}
        </label>
        <p
          id={descriptionId}
          className="text-xs leading-relaxed text-ink-secondary"
        >
          {description}
        </p>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:ring-offset-2 ${
          checked ? 'bg-emerald-600' : 'bg-border-strong'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-surface shadow-xs transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}
