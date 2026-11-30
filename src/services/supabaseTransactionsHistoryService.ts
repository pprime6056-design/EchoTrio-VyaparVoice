
import { supabase } from '../lib/supabase'
import type { TransactionRecord, TransactionsService } from '../types'

interface DbTransaction {
  id: string
  customer_id: string | null
  transaction_type: 'CREDIT' | 'PAYMENT' | 'SALE' | 'EXPENSE'
  amount_paise: number
  description: string | null
  occurred_at: string
}

interface DbCustomer {
  id: string
  name: string
}

function getPeriodBucket(
  date: Date,
): TransactionRecord['periodBucket'] {
  const now = new Date()

  const today = new Date(now)
  today.setHours(0, 0, 0, 0)

  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const recordDay = new Date(date)
  recordDay.setHours(0, 0, 0, 0)

  if (recordDay.getTime() === today.getTime()) {
    return 'today'
  }

  if (recordDay.getTime() === yesterday.getTime()) {
    return 'yesterday'
  }

  const lastSevenDays = new Date(today)
  lastSevenDays.setDate(lastSevenDays.getDate() - 6)

  if (recordDay >= lastSevenDays) {
    return 'last_7_days'
  }

  return 'earlier'
}

function mapTransactionType(
  type: DbTransaction['transaction_type'],
): TransactionRecord['type'] {
  switch (type) {
    case 'CREDIT':
      return 'Credit Sale'

    case 'PAYMENT':
      return 'Payment'

    case 'SALE':
      return 'Sale'

    case 'EXPENSE':
      return 'Expense'
  }
}

export function createSupabaseTransactionsHistoryService(
  shopId: string,
): TransactionsService {
  if (!shopId) {
    throw new Error('A shop ID is required.')
  }

  return {
    async listTransactions() {
      // Fetch transactions belonging to this shop
      const { data: transactionData, error: transactionError } =
        await supabase
          .from('transactions')
          .select(
            'id, customer_id, transaction_type, amount_paise, description, occurred_at',
          )
          .eq('shop_id', shopId)
          .order('occurred_at', { ascending: false })

      if (transactionError) {
        throw transactionError
      }

      const transactions =
        (transactionData ?? []) as DbTransaction[]

      // Fetch customers for displaying customer names
      const { data: customerData, error: customerError } =
        await supabase
          .from('customers')
          .select('id, name')
          .eq('shop_id', shopId)

      if (customerError) {
        throw customerError
      }

      const customers = (customerData ?? []) as DbCustomer[]

      const customerMap = new Map(
        customers.map((customer) => [
          customer.id,
          customer.name,
        ]),
      )

      // Convert database records into the UI format
      return transactions.map((transaction) => {
        const date = new Date(transaction.occurred_at)

        const transactionType = mapTransactionType(
          transaction.transaction_type,
        )

        const partyName = transaction.customer_id
          ? customerMap.get(transaction.customer_id) ?? 'Unknown Customer'
          : 'Shop'

        return {
          id: transaction.id,

          date: date.toLocaleDateString('en-IN'),

          time: date.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),

          partyName,

          type: transactionType,

          description:
            transaction.description ?? transactionType,

          amount: Number(transaction.amount_paise) / 100,

          status:
            transaction.transaction_type === 'CREDIT'
              ? 'Pending'
              : transaction.transaction_type === 'SALE'
                ? 'Paid'
                : 'Recorded',

          periodBucket: getPeriodBucket(date),
        } satisfies TransactionRecord
      })
    },
  }
}
