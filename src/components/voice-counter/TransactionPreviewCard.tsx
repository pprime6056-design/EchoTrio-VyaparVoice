
import { CheckCircle2, FileSpreadsheet, RotateCcw, XCircle } from 'lucide-react'
import type { FormEvent } from 'react'
import {
  VOICE_PAYMENT_METHODS,
  VOICE_TRANSACTION_TYPES,
} from '../../data/voiceCounter'
import { formatINR } from '../../services'
import type {
  ConfirmedDemoTransaction,
  VoiceCounterStatus,
  VoiceDraftTransaction,
  VoicePaymentMethod,
  VoiceTransactionType,
} from '../../types'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui'

export interface TransactionPreviewCardProps {
  draft: VoiceDraftTransaction | null
  status: VoiceCounterStatus
  isSubmitting: boolean
  hasManualEdits?: boolean
  confirmedTransaction: ConfirmedDemoTransaction | null
  onUpdateDraft: (updated: VoiceDraftTransaction) => void
  onConfirm: () => void
  onCancel: () => void
  onStartNew: () => void
}

const INPUT_CLASS =
  'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink-primary transition-colors focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15 disabled:cursor-not-allowed disabled:bg-surface-muted'

export function TransactionPreviewCard({
  draft,
  status,
  isSubmitting,
  hasManualEdits = false,
  confirmedTransaction,
  onUpdateDraft,
  onConfirm,
  onCancel,
  onStartNew,
}: TransactionPreviewCardProps) {
  const isProcessing = status === 'processing'

  const handleFieldChange = <K extends keyof VoiceDraftTransaction>(
    key: K,
    value: VoiceDraftTransaction[K],
  ) => {
    if (!draft) return

    if (key === 'quantity') {
      const nextQty = Math.max(0, Number(value) || 0)

      onUpdateDraft({
        ...draft,
        quantity: nextQty,
        totalAmount: Math.round(nextQty * draft.unitPrice),
      })

      return
    }

    if (key === 'unitPrice') {
      const nextPrice = Math.max(0, Number(value) || 0)

      onUpdateDraft({
        ...draft,
        unitPrice: nextPrice,
        totalAmount: Math.round(draft.quantity * nextPrice),
      })

      return
    }

    onUpdateDraft({
      ...draft,
      [key]: value,
    })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onConfirm()
  }

  const canConfirm =
    Boolean(draft) &&
    draft!.customerName.trim().length > 0 &&
    draft!.description.trim().length > 0 &&
    draft!.totalAmount > 0 &&
    !isProcessing &&
    !isSubmitting

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>Transaction Preview</CardTitle>
          <CardDescription>
            Review and edit transaction details before saving
          </CardDescription>
        </div>

        {draft && !confirmedTransaction ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {hasManualEdits ? (
              <Badge variant="amber">Edited</Badge>
            ) : null}

            <Badge variant="navy" className="font-semibold tabular-nums">
              {formatINR(draft.totalAmount)}
            </Badge>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-1 flex-col">
        {confirmedTransaction ? (
          <div className="flex flex-1 flex-col justify-between gap-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-ink-primary">
                      Transaction Saved Successfully
                    </h3>

                    <Badge variant="emerald">
                      Saved
                    </Badge>
                  </div>

                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Saved to your shop database on{' '}
                    {confirmedTransaction.recordedAt}.
                  </p>

                  <p className="mt-1 break-all text-xs text-ink-muted">
                    Reference ID: {confirmedTransaction.referenceId}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-3 rounded-lg border border-emerald-200/80 bg-surface p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-muted">
                    Customer
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink-primary">
                    {confirmedTransaction.draft.customerName || 'Shop'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-ink-muted">
                    Transaction Type
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink-primary">
                    {confirmedTransaction.draft.transactionType}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs text-ink-muted">
                    Product / Description
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink-primary">
                    {confirmedTransaction.draft.description}
                    {' '}(Qty: {confirmedTransaction.draft.quantity} ×{' '}
                    {formatINR(confirmedTransaction.draft.unitPrice)})
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-ink-muted">
                    Payment Method
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink-primary">
                    {confirmedTransaction.draft.paymentMethod}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-ink-muted">
                    Total Amount
                  </dt>
                  <dd className="mt-0.5 font-display text-base font-bold text-emerald-700 tabular-nums">
                    {formatINR(confirmedTransaction.draft.totalAmount)}
                  </dd>
                </div>
              </dl>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                <p className="text-xs font-medium text-emerald-800">
                  Your transaction has been recorded. You can view it in the Transactions page.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                variant="primary"
                size="md"
                onClick={onStartNew}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Record Another Entry</span>
              </Button>
            </div>
          </div>
        ) : !draft ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/60 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-900">
              <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
            </div>

            <h3 className="mt-4 text-sm font-semibold text-ink-primary">
              {isProcessing
                ? 'Preparing transaction preview...'
                : 'Waiting for voice input'}
            </h3>

            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-ink-muted">
              {isProcessing
                ? 'Extracting customer name, item details, payment method, and INR totals.'
                : 'Start and stop simulated recording or select a Demo Voice Sample to populate editable transaction fields.'}
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col justify-between gap-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Customer */}
              <div className="space-y-1.5">
                <label
                  htmlFor="vc-customer-name"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Customer Name
                </label>

                <input
                  id="vc-customer-name"
                  type="text"
                  value={draft.customerName}
                  disabled={isProcessing || isSubmitting}
                  onChange={(event) =>
                    handleFieldChange('customerName', event.target.value)
                  }
                  placeholder="e.g. Sharma Kirana Store"
                  className={INPUT_CLASS}
                />
              </div>

              {/* Transaction type */}
              <div className="space-y-1.5">
                <label
                  htmlFor="vc-transaction-type"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Transaction Type
                </label>

                <select
                  id="vc-transaction-type"
                  value={draft.transactionType}
                  disabled={isProcessing || isSubmitting}
                  onChange={(event) =>
                    handleFieldChange(
                      'transactionType',
                      event.target.value as VoiceTransactionType,
                    )
                  }
                  className={INPUT_CLASS}
                >
                  {VOICE_TRANSACTION_TYPES.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="vc-description"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Product or Description
                </label>

                <input
                  id="vc-description"
                  type="text"
                  value={draft.description}
                  disabled={isProcessing || isSubmitting}
                  onChange={(event) =>
                    handleFieldChange('description', event.target.value)
                  }
                  placeholder="e.g. Basmati Rice (25kg Bag)"
                  className={INPUT_CLASS}
                />
              </div>

              {/* Quantity */}
              <div className="space-y-1.5">
                <label
                  htmlFor="vc-quantity"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Quantity
                </label>

                <input
                  id="vc-quantity"
                  type="number"
                  min={1}
                  step={1}
                  value={draft.quantity}
                  disabled={isProcessing || isSubmitting}
                  onChange={(event) =>
                    handleFieldChange('quantity', Number(event.target.value))
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              {/* Unit price */}
              <div className="space-y-1.5">
                <label
                  htmlFor="vc-unit-price"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Unit Price (INR)
                </label>

                <input
                  id="vc-unit-price"
                  type="number"
                  min={0}
                  step={1}
                  value={draft.unitPrice}
                  disabled={isProcessing || isSubmitting}
                  onChange={(event) =>
                    handleFieldChange('unitPrice', Number(event.target.value))
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              {/* Payment method */}
              <div className="space-y-1.5 sm:col-span-2">
                <span className="block text-xs font-semibold text-ink-secondary">
                  Payment Method
                </span>

                <div
                  role="group"
                  aria-label="Select payment method"
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {VOICE_PAYMENT_METHODS.map((method: VoicePaymentMethod) => {
                    const isSelected = draft.paymentMethod === method

                    return (
                      <button
                        key={method}
                        type="button"
                        disabled={isProcessing || isSubmitting}
                        onClick={() =>
                          handleFieldChange('paymentMethod', method)
                        }
                        aria-pressed={isSelected}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? 'border-navy-900 bg-navy-900 text-white shadow-xs'
                            : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                        }`}
                      >
                        {method}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Total */}
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="vc-total-amount"
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Total Amount (INR)
                  </label>

                  <span className="text-xs font-medium text-emerald-700 tabular-nums">
                    Formatted: {formatINR(draft.totalAmount)}
                  </span>
                </div>

                <input
                  id="vc-total-amount"
                  type="number"
                  min={0}
                  step={1}
                  value={draft.totalAmount}
                  disabled={isProcessing || isSubmitting}
                  onChange={(event) =>
                    handleFieldChange(
                      'totalAmount',
                      Math.max(0, Number(event.target.value) || 0),
                    )
                  }
                  className={`${INPUT_CLASS} font-display text-base font-bold text-navy-900 tabular-nums`}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isProcessing || isSubmitting}
                onClick={onCancel}
                className="w-full sm:w-auto"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Cancel</span>
              </Button>

              <Button
                type="submit"
                variant="accent"
                size="md"
                disabled={!canConfirm}
                className="w-full sm:w-auto"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSubmitting ? 'Saving Transaction...' : 'Confirm & Save'}
                </span>
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
