export type CustomerStatus = 'Overdue' | 'Pending' | 'Settled'

export type CustomerFilterStatus = 'All' | CustomerStatus

export interface CustomerRecord {
  id: string
  name: string
  businessType: string
  phone: string
  city: string
  outstandingAmount: number
  collectedThisWeek: number
  lastTransactionDate: string
  lastTransactionSummary: string
  dueInfo: string
  status: CustomerStatus
}

export interface CustomerStatusCounts {
  All: number
  Overdue: number
  Pending: number
  Settled: number
}

export type CustomerLedgerTransactionType =
  | 'Opening Balance'
  | 'Credit Sale'
  | 'Cash Sale'
  | 'UPI Sale'
  | 'Payment Received'
  | 'Credit Note'

export interface CustomerLedgerEntry {
  id: string
  customerId: string
  date: string
  description: string
  transactionType: CustomerLedgerTransactionType
  debit: number
  credit: number
  balance: number
}

export type CustomerFormMode = 'add' | 'edit'

export interface CustomerProfileInput {
  name: string
  phone: string
  businessType: string
  city: string
}

export type CustomerFormErrors = Partial<
  Record<keyof CustomerProfileInput, string>
>

/**
 * Async service boundary for customer directory, profile management, and read-only ledger loading.
 * Replace `demoCustomersService` with Dinesh's Supabase/backend implementation later.
 */
export interface CustomersService {
  listCustomers: () => Promise<CustomerRecord[]>
  listLedgerEntries: (
    customerId: string,
  ) => Promise<readonly CustomerLedgerEntry[]>
  addCustomer: (input: CustomerProfileInput) => Promise<CustomerRecord>
  updateCustomerProfile: (
    customerId: string,
    input: CustomerProfileInput,
  ) => Promise<CustomerRecord>
}
