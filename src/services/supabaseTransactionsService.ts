import { supabase } from '../lib/supabase'
import { createSupabaseCustomersService } from './supabaseCustomersService'
import type { VoiceDraftTransaction } from '../types'

export type DbTransactionType =
  | 'CREDIT'
  | 'PAYMENT'
  | 'SALE'
  | 'EXPENSE'

interface RecordedTransaction {
  id: string
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

function getDbTransactionType(
  draft: VoiceDraftTransaction,
): DbTransactionType {
  if (draft.transactionType === 'Payment Received') {
    return 'PAYMENT'
  }

  if (draft.transactionType === 'Expense') {
    return 'EXPENSE'
  }

  if (draft.transactionType === 'Purchase') {
    return 'EXPENSE'
  }

  if (
    draft.transactionType === 'Sale' &&
    draft.paymentMethod === 'Credit'
  ) {
    return 'CREDIT'
  }

  return 'SALE'
}

export async function recordSupabaseVoiceTransaction(
  shopId: string,
  draft: VoiceDraftTransaction,
) {
  if (!shopId) {
    throw new Error('Shop session is missing.')
  }

  if (!Number.isFinite(draft.totalAmount) || draft.totalAmount <= 0) {
    throw new Error('Enter a valid transaction amount.')
  }

  const amountPaise = Math.round(draft.totalAmount * 100)

  if (!Number.isSafeInteger(amountPaise)) {
    throw new Error('Transaction amount is too large.')
  }

  const transactionType = getDbTransactionType(draft)

  let customerId: string | null = null

  if (
    transactionType === 'CREDIT' ||
    transactionType === 'PAYMENT'
  ) {
    const customerName = normalizeName(draft.customerName)

    if (!customerName) {
      throw new Error('A customer name is required.')
    }

    const customersService =
      createSupabaseCustomersService(shopId)

    const customers = await customersService.listCustomers()

    const matches = customers.filter(
      (customer) =>
        normalizeName(customer.name) === customerName,
    )

    if (matches.length === 0) {
      throw new Error(
        `Customer "${draft.customerName}" was not found. Add the customer first.`,
      )
    }

    if (matches.length > 1) {
      throw new Error(
        `More than one customer matches "${draft.customerName}". Select the correct customer first.`,
      )
    }

    customerId = matches[0].id
  }

  const description = [
    draft.description.trim(),
    `Qty: ${draft.quantity}`,
    `Payment: ${draft.paymentMethod}`,
  ]
    .filter(Boolean)
    .join(' | ')
    .slice(0, 1000)

  const idempotencyKey = crypto.randomUUID()

  const { data, error } = await supabase.rpc(
    'record_shop_transaction',
    {
      p_shop_id: shopId,
      p_customer_id: customerId,
      p_transaction_type: transactionType,
      p_amount_paise: amountPaise,
      p_description: description,
      p_entry_method: 'voice',
      p_idempotency_key: idempotencyKey,
    },
  )

  if (error) {
    throw error
  }

  const transaction = (
    Array.isArray(data) ? data[0] : data
  ) as RecordedTransaction | null

  if (!transaction?.id) {
    throw new Error(
      'Transaction was not returned by the database.',
    )
  }

  return {
    referenceId: transaction.id,
    recordedAt: new Date().toLocaleString('en-IN'),
    draft,
  }
}