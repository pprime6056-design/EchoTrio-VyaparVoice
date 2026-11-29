import { AlertCircle, Info, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { validateCustomerProfile } from '../../services'
import type {
  CustomerFormErrors,
  CustomerFormMode,
  CustomerProfileInput,
  CustomerRecord,
} from '../../types'
import { Badge, Button } from '../ui'

export interface CustomerFormModalProps {
  isOpen: boolean
  mode: CustomerFormMode
  initialCustomer?: CustomerRecord | null
  isSubmitting?: boolean
  submitError?: string | null
  onClose: () => void
  onSubmit: (values: CustomerProfileInput) => Promise<void> | void
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

function getInitialValues(
  mode: CustomerFormMode,
  initialCustomer?: CustomerRecord | null,
): CustomerProfileInput {
  if (mode === 'edit' && initialCustomer) {
    return {
      name: initialCustomer.name,
      phone: initialCustomer.phone,
      businessType: initialCustomer.businessType,
      city: initialCustomer.city,
    }
  }

  return {
    name: '',
    phone: '',
    businessType: '',
    city: '',
  }
}

interface CustomerFormDialogContentProps {
  mode: CustomerFormMode
  initialCustomer?: CustomerRecord | null
  isSubmitting: boolean
  submitError: string | null
  onClose: () => void
  onSubmit: (values: CustomerProfileInput) => Promise<void> | void
}

function CustomerFormDialogContent({
  mode,
  initialCustomer,
  isSubmitting,
  submitError,
  onClose,
  onSubmit,
}: CustomerFormDialogContentProps) {
  const [values, setValues] = useState<CustomerProfileInput>(() =>
    getInitialValues(mode, initialCustomer),
  )
  const [errors, setErrors] = useState<CustomerFormErrors>({})
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)

  const modalRef = useRef<HTMLDivElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const businessInputRef = useRef<HTMLInputElement>(null)
  const cityInputRef = useRef<HTMLInputElement>(null)
  const previousFocusedRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const isSubmittingRef = useRef(isSubmitting)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    isSubmittingRef.current = isSubmitting
  }, [isSubmitting])

  useEffect(() => {
    previousFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimerId = window.setTimeout(() => {
      nameInputRef.current?.focus()
    }, 0)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (!isSubmittingRef.current) {
          onCloseRef.current()
        }
        return
      }

      if (event.key !== 'Tab' || !modalRef.current) {
        return
      }

      const focusables = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )
      if (focusables.length === 0) {
        event.preventDefault()
        return
      }

      const active =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
      const currentIndex = active ? focusables.indexOf(active) : -1

      event.preventDefault()

      if (event.shiftKey) {
        const prevIndex =
          currentIndex <= 0 ? focusables.length - 1 : currentIndex - 1
        focusables[prevIndex].focus()
      } else {
        const nextIndex =
          currentIndex === -1 || currentIndex >= focusables.length - 1
            ? 0
            : currentIndex + 1
        focusables[nextIndex].focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.clearTimeout(focusTimerId)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocusedRef.current?.focus()
    }
  }, [])

  const handleFieldChange = (
    field: keyof CustomerProfileInput,
    nextValue: string,
  ) => {
    const nextValues = {
      ...values,
      [field]: nextValue,
    }
    setValues(nextValues)

    if (hasAttemptedSubmit) {
      const nextErrors = validateCustomerProfile(nextValues)
      setErrors((prev) => ({
        ...prev,
        [field]: nextErrors[field],
      }))
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return

    setHasAttemptedSubmit(true)

    const validationErrors = validateCustomerProfile(values)
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.name) {
        nameInputRef.current?.focus()
      } else if (validationErrors.phone) {
        phoneInputRef.current?.focus()
      } else if (validationErrors.businessType) {
        businessInputRef.current?.focus()
      } else if (validationErrors.city) {
        cityInputRef.current?.focus()
      }
      return
    }

    void onSubmit(values)
  }

  const isEditMode = mode === 'edit'

  const getInputClass = (hasError: boolean) =>
    `w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-surface-muted ${
      hasError
        ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/15'
        : 'border-border focus:border-navy-700 focus:ring-navy-700/15'
    }`

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px]"
        onClick={() => {
          if (!isSubmitting) {
            onClose()
          }
        }}
        aria-hidden="true"
      />

      {/* Dialog Panel */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-form-title"
        aria-describedby="customer-form-description"
        tabIndex={-1}
        className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-elevated focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="customer-form-title"
                className="font-display text-lg font-bold tracking-tight text-ink-primary"
              >
                {isEditMode ? 'Edit Customer Profile' : 'Add Customer'}
              </h2>
              <Badge variant="amber">Demo Mode</Badge>
            </div>
            <p
              id="customer-form-description"
              className="text-xs text-ink-secondary"
            >
              {isEditMode
                ? `Update contact details for ${initialCustomer?.name ?? 'this customer'}.`
                : 'Create a new party profile in the temporary demo directory.'}
            </p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close customer form"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 disabled:pointer-events-none disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-1 flex-col overflow-y-auto"
        >
          <div className="space-y-4 px-5 py-5 sm:px-6">
            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">{submitError}</p>
              </div>
            ) : null}

            <div className="flex items-start gap-2.5 rounded-lg border border-navy-100 bg-navy-50/70 px-3.5 py-2.5 text-xs text-navy-900">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-navy-700"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                {isEditMode
                  ? 'Demo mode: Changes are temporary and reset on page reload. Existing balance, status, and ledger entries stay unchanged.'
                  : 'Demo mode: New customers are temporary (reset on page reload) and start with ₹0 balance, Settled status, and an empty ledger.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="customer-form-name"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Customer Name <span className="text-rose-600">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="customer-form-name"
                type="text"
                required
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={errors.name ? 'true' : 'false'}
                aria-describedby={
                  errors.name ? 'customer-form-name-error' : undefined
                }
                value={values.name}
                onChange={(event) =>
                  handleFieldChange('name', event.target.value)
                }
                placeholder="e.g. Deshmukh Kirana Stores"
                className={getInputClass(Boolean(errors.name))}
              />
              {errors.name ? (
                <p
                  id="customer-form-name-error"
                  role="alert"
                  className="text-xs font-medium text-rose-600"
                >
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="customer-form-phone"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Phone Number <span className="text-rose-600">*</span>
              </label>
              <input
                ref={phoneInputRef}
                id="customer-form-phone"
                type="tel"
                inputMode="tel"
                required
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={errors.phone ? 'true' : 'false'}
                aria-describedby={
                  errors.phone
                    ? 'customer-form-phone-error'
                    : 'customer-form-phone-hint'
                }
                value={values.phone}
                onChange={(event) =>
                  handleFieldChange('phone', event.target.value)
                }
                placeholder="e.g. +91 98204 51212"
                className={`${getInputClass(Boolean(errors.phone))} tabular-nums`}
              />
              {errors.phone ? (
                <p
                  id="customer-form-phone-error"
                  role="alert"
                  className="text-xs font-medium text-rose-600"
                >
                  {errors.phone}
                </p>
              ) : (
                <p
                  id="customer-form-phone-hint"
                  className="text-[11px] text-ink-muted"
                >
                  Enter a 10-digit Indian mobile number (with or without +91).
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="customer-form-business"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Business Type <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={businessInputRef}
                  id="customer-form-business"
                  type="text"
                  required
                  disabled={isSubmitting}
                  aria-required="true"
                  aria-invalid={errors.businessType ? 'true' : 'false'}
                  aria-describedby={
                    errors.businessType
                      ? 'customer-form-business-error'
                      : undefined
                  }
                  value={values.businessType}
                  onChange={(event) =>
                    handleFieldChange('businessType', event.target.value)
                  }
                  placeholder="e.g. Grocery & Staples"
                  className={getInputClass(Boolean(errors.businessType))}
                />
                {errors.businessType ? (
                  <p
                    id="customer-form-business-error"
                    role="alert"
                    className="text-xs font-medium text-rose-600"
                  >
                    {errors.businessType}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="customer-form-city"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  City <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={cityInputRef}
                  id="customer-form-city"
                  type="text"
                  required
                  disabled={isSubmitting}
                  aria-required="true"
                  aria-invalid={errors.city ? 'true' : 'false'}
                  aria-describedby={
                    errors.city ? 'customer-form-city-error' : undefined
                  }
                  value={values.city}
                  onChange={(event) =>
                    handleFieldChange('city', event.target.value)
                  }
                  placeholder="e.g. Pune"
                  className={getInputClass(Boolean(errors.city))}
                />
                {errors.city ? (
                  <p
                    id="customer-form-city-error"
                    role="alert"
                    className="text-xs font-medium text-rose-600"
                  >
                    {errors.city}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-border bg-canvas/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isSubmitting}
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              size="md"
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isEditMode ? 'Saving...' : 'Adding...'}</span>
                </>
              ) : (
                <span>{isEditMode ? 'Save Changes' : 'Add Customer'}</span>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function CustomerFormModal({
  isOpen,
  mode,
  initialCustomer,
  isSubmitting = false,
  submitError = null,
  onClose,
  onSubmit,
}: CustomerFormModalProps) {
  if (!isOpen) {
    return null
  }

  const formKey =
    mode === 'edit' ? `edit-${initialCustomer?.id ?? 'unknown'}` : 'add'

  return (
    <CustomerFormDialogContent
      key={formKey}
      mode={mode}
      initialCustomer={initialCustomer}
      isSubmitting={isSubmitting}
      submitError={submitError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  )
}
