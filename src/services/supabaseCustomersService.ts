import type {
  CustomerLedgerEntry,
  CustomerProfileInput,
  CustomerRecord,
  CustomersService,
  CustomerLedgerTransactionType,
} from '../types/index.ts'
import { supabase } from '../lib/supabase'
import { formatINR } from './formatters'
import { formatIndianPhone, validateCustomerProfile } from './customerProfile'

interface DbCustomer {
  id: string
  name: string
  phone: string | null
  business_type: string
  city: string
  created_at: string
}

interface DbTransaction {
  id: string
  customer_id: string | null
  transaction_type: 'CREDIT' | 'PAYMENT' | 'SALE' | 'EXPENSE'
  amount_paise: number
  description: string | null
  occurred_at: string
}

function dateLabel(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function startOfWeek(): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  const daysFromMonday = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - daysFromMonday)
  return date
}

function ledgerType(
  type: DbTransaction['transaction_type'],
): CustomerLedgerTransactionType | null {
  if (type === 'CREDIT') return 'Credit Sale'
  if (type === 'PAYMENT') return 'Payment Received'
  return null
}

function buildCustomer(
  row: DbCustomer,
  transactions: DbTransaction[],
): CustomerRecord {
  const customerTransactions = transactions
    .filter((txn) => txn.customer_id === row.id)
    .sort(
      (a, b) =>
        new Date(a.occurred_at).getTime() -
        new Date(b.occurred_at).getTime(),
    )

  let outstandingPaise = 0
  let collectedThisWeekPaise = 0
  const weekStart = startOfWeek()

  for (const txn of customerTransactions) {
    if (txn.transaction_type === 'CREDIT') {
      outstandingPaise += Number(txn.amount_paise)
    }
    if (txn.transaction_type === 'PAYMENT') {
      outstandingPaise -= Number(txn.amount_paise)

      if (new Date(txn.occurred_at) >= weekStart) {
        collectedThisWeekPaise += Number(txn.amount_paise)
      }
    }
  }

  const latest = customerTransactions.at(-1)
  const outstandingAmount = Math.max(0, outstandingPaise) / 100
  const latestLabel = latest
    ? latest.transaction_type === 'CREDIT'
      ? 'Credit Sale'
      : latest.transaction_type === 'PAYMENT'
        ? 'Payment Received'
        : latest.transaction_type
    : 'No transactions yet'

  return {
    id: row.id,
    name: row.name,
    businessType: row.business_type || 'General',
    phone: row.phone ?? '',
    city: row.city ?? '',
    outstandingAmount,
    collectedThisWeek: collectedThisWeekPaise / 100,
    lastTransactionDate: latest ? dateLabel(latest.occurred_at) : '—',
    lastTransactionSummary: latest
      ? `${latestLabel} · ${formatINR(Number(latest.amount_paise) / 100)}`
      : 'No transactions yet',
    dueInfo: outstandingAmount > 0 ? 'Outstanding balance' : 'All dues settled',
    status: outstandingAmount > 0 ? 'Pending' : 'Settled',
  }
}

function validateInput(input: CustomerProfileInput): void {
  const errors = validateCustomerProfile(input)
  const firstError = Object.values(errors)[0]
  if (firstError) throw new Error(firstError)
}

export function createSupabaseCustomersService(
  shopId: string,
): CustomersService {
  if (!shopId) throw new Error('A shop ID is required.')

  async function fetchCustomers(): Promise<DbCustomer[]> {
    const { data, error } = await supabase
      .from('customers')
      .select('id, name, phone, business_type, city, created_at')
      .eq('shop_id', shopId)
      .is('archived_at', null)
      .order('created_at', { ascending: false })

    if (error) throw error
    return (data ?? []) as DbCustomer[]
  }

  async function fetchTransactions(): Promise<DbTransaction[]> {
    const { data, error } = await supabase
      .from('transactions')
      .select(
        'id, customer_id, transaction_type, amount_paise, description, occurred_at',
      )
      .eq('shop_id', shopId)
      .order('occurred_at', { ascending: true })

    if (error) throw error
    return (data ?? []) as DbTransaction[]
  }

  return {
    async listCustomers(): Promise<CustomerRecord[]> {
      const [customers, transactions] = await Promise.all([
        fetchCustomers(),
        fetchTransactions(),
      ])

      return customers.map((customer) =>
        buildCustomer(customer, transactions),
      )
    },

    async listLedgerEntries(
      customerId: string,
    ): Promise<readonly CustomerLedgerEntry[]> {
      const { data, error } = await supabase
        .from('transactions')
        .select(
          'id, customer_id, transaction_type, amount_paise, description, occurred_at',
        )
        .eq('shop_id', shopId)
        .eq('customer_id', customerId)
        .in('transaction_type', ['CREDIT', 'PAYMENT'])
        .order('occurred_at', { ascending: true })

      if (error) throw error

      let balancePaise = 0
      const entries: CustomerLedgerEntry[] = []

      for (const raw of (data ?? []) as DbTransaction[]) {
        const type = ledgerType(raw.transaction_type)
        if (!type) continue

        const amount = Number(raw.amount_paise)
        const isCreditSale = raw.transaction_type === 'CREDIT'

        if (isCreditSale) balancePaise += amount
        else balancePaise -= amount

        entries.push({
          id: raw.id,
          customerId,
          date: dateLabel(raw.occurred_at),
          description: raw.description ?? type,
          transactionType: type,
          debit: isCreditSale ? amount / 100 : 0,
          credit: isCreditSale ? 0 : amount / 100,
          balance: balancePaise / 100,
        })
      }

      return entries
    },

    async addCustomer(input: CustomerProfileInput): Promise<CustomerRecord> {
      validateInput(input)

      const { data, error } = await supabase
        .from('customers')
        .insert({
          shop_id: shopId,
          name: input.name.trim(),
          phone: formatIndianPhone(input.phone),
          business_type: input.businessType.trim(),
          city: input.city.trim(),
        })
        .select('id, name, phone, business_type, city, created_at')
        .single()

      if (error) throw error

      return buildCustomer(data as DbCustomer, [])
    },

    async updateCustomerProfile(
      customerId: string,
      input: CustomerProfileInput,
    ): Promise<CustomerRecord> {
      validateInput(input)

      const { data, error } = await supabase
        .from('customers')
        .update({
          name: input.name.trim(),
          phone: formatIndianPhone(input.phone),
          business_type: input.businessType.trim(),
          city: input.city.trim(),
        })
        .eq('shop_id', shopId)
        .eq('id', customerId)
        .select('id, name, phone, business_type, city, created_at')
        .single()

      if (error) throw error

      const transactions = await fetchTransactions()
      return buildCustomer(data as DbCustomer, transactions)
    },
  }
}
