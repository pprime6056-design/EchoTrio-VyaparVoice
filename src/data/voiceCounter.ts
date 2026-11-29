import type {
  DemoVoicePreset,
  VoicePaymentMethod,
  VoiceTransactionType,
} from '../types'

export const VOICE_PAYMENT_METHODS: readonly VoicePaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Credit',
] as const

export const VOICE_TRANSACTION_TYPES: readonly VoiceTransactionType[] = [
  'Sale',
  'Payment Received',
  'Expense',
  'Purchase',
] as const

/**
 * Illustrative demo voice commands for testing Voice Counter without a microphone.
 */
export const DEMO_VOICE_PRESETS: readonly DemoVoicePreset[] = [
  {
    id: 'credit-sale-sharma',
    label: 'Credit Sale · Sharma Kirana',
    transcript:
      'Add a credit sale for Sharma Kirana Store, 10 bags Basmati Rice 25kg at 1,450 rupees per bag.',
    parsedDraft: {
      customerName: 'Sharma Kirana Store',
      description: 'Basmati Rice (25kg Bag)',
      quantity: 10,
      unitPrice: 1450,
      totalAmount: 14500,
      paymentMethod: 'Credit',
      transactionType: 'Sale',
    },
  },
  {
    id: 'upi-payment-patel',
    label: 'UPI Collection · Patel Agro',
    transcript:
      'Received 18,500 rupees via UPI from Patel Agro Traders against pending bill.',
    parsedDraft: {
      customerName: 'Patel Agro Traders',
      description: 'Pending Bill Settlement',
      quantity: 1,
      unitPrice: 18500,
      totalAmount: 18500,
      paymentMethod: 'UPI',
      transactionType: 'Payment Received',
    },
  },
  {
    id: 'cash-sale-verma',
    label: 'Cash Sale · Verma Dairy',
    transcript:
      'Cash sale to Verma Sweets & Dairy for 15 cartons Cooking Oil 1L at 1,680 rupees each.',
    parsedDraft: {
      customerName: 'Verma Sweets & Dairy',
      description: 'Refined Cooking Oil (1L Carton)',
      quantity: 15,
      unitPrice: 1680,
      totalAmount: 25200,
      paymentMethod: 'Cash',
      transactionType: 'Sale',
    },
  },
] as const
