import {
  CUSTOMERS_DATA,
  getCustomerLedgerEntries,
} from '../data/customers.ts'
import type {
  CustomerLedgerEntry,
  CustomerProfileInput,
  CustomerRecord,
  CustomersService,
} from '../types/index.ts'
import {
  createNewCustomerRecord,
  updateCustomerProfileRecord,
  validateCustomerProfile,
} from './customerProfile.ts'

export interface DemoCustomersServiceOptions {
  latencyMs?: number
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/**
 * Creates an in-memory demo implementation of `CustomersService`.
 * State lives strictly in memory and resets on a full browser reload.
 */
export function createDemoCustomersService(
  options: DemoCustomersServiceOptions = {},
): CustomersService {
  const latencyMs = options.latencyMs ?? 180
  let customersStore: CustomerRecord[] = CUSTOMERS_DATA.map((customer) => ({
    ...customer,
  }))

  return {
    async listCustomers(): Promise<CustomerRecord[]> {
      await delay(latencyMs)
      return customersStore.map((customer) => ({ ...customer }))
    },

    async listLedgerEntries(
      customerId: string,
    ): Promise<readonly CustomerLedgerEntry[]> {
      await delay(Math.min(latencyMs, 140))
      return getCustomerLedgerEntries(customerId).map((entry) => ({
        ...entry,
      }))
    },

    async addCustomer(input: CustomerProfileInput): Promise<CustomerRecord> {
      await delay(Math.min(latencyMs, 140))

      const errors = validateCustomerProfile(input)
      const firstError = Object.values(errors)[0]
      if (firstError) {
        throw new Error(firstError)
      }

      const created = createNewCustomerRecord(input, customersStore)
      customersStore = [created, ...customersStore]
      return { ...created }
    },

    async updateCustomerProfile(
      customerId: string,
      input: CustomerProfileInput,
    ): Promise<CustomerRecord> {
      await delay(Math.min(latencyMs, 140))

      const errors = validateCustomerProfile(input)
      const firstError = Object.values(errors)[0]
      if (firstError) {
        throw new Error(firstError)
      }

      const existing = customersStore.find(
        (customer) => customer.id === customerId,
      )
      if (!existing) {
        throw new Error(`Customer "${customerId}" could not be found.`)
      }

      const updated = updateCustomerProfileRecord(existing, input)
      customersStore = customersStore.map((customer) =>
        customer.id === customerId ? updated : customer,
      )
      return { ...updated }
    },
  }
}

export const demoCustomersService: CustomersService =
  createDemoCustomersService()
