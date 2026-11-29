export type VoiceCounterStatus = 'idle' | 'listening' | 'processing' | 'completed'

export type VoicePaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Credit'

export type VoiceTransactionType =
  | 'Sale'
  | 'Payment Received'
  | 'Expense'
  | 'Purchase'

export type CustomerExtractionSource =
  | 'preset'
  | 'subject'
  | 'preposition'
  | 'label'
  | 'fallback'

export interface CustomerExtractionResult {
  customerName: string
  source: CustomerExtractionSource
}

export interface VoiceDraftTransaction {
  customerName: string
  description: string
  quantity: number
  unitPrice: number
  totalAmount: number
  paymentMethod: VoicePaymentMethod
  transactionType: VoiceTransactionType
}

export interface DemoVoicePreset {
  id: string
  label: string
  transcript: string
  parsedDraft: VoiceDraftTransaction
}

export interface ConfirmedDemoTransaction {
  referenceId: string
  recordedAt: string
  draft: VoiceDraftTransaction
}

/**
 * Service contract for speech-to-text parsing and transaction submission.
 * Replace the demo implementation with real STT and backend API calls later.
 */
export interface VoiceCounterService {
  parseTranscript: (transcript: string) => Promise<VoiceDraftTransaction>
  submitDemoTransaction: (
    draft: VoiceDraftTransaction,
  ) => Promise<ConfirmedDemoTransaction>
}
