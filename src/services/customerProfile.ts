import type {
  CustomerFormErrors,
  CustomerProfileInput,
  CustomerRecord,
} from '../types/index.ts'

/**
 * Normalizes a valid Indian 10-digit mobile number to "+91 XXXXX XXXXX".
 */
export function extractIndianMobileDigits(rawPhone: string): string | null {
  const trimmed = rawPhone.trim()
  if (!trimmed || /[a-zA-Z]/.test(trimmed)) {
    return null
  }

  let digits = trimmed.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2)
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  if (digits.length !== 10) {
    return null
  }

  return digits
}

export function formatIndianPhone(rawPhone: string): string {
  const digits = extractIndianMobileDigits(rawPhone)
  if (!digits) {
    return rawPhone.trim()
  }
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}

/**
 * Validates customer profile fields for Add and Edit forms.
 */
export function validateCustomerProfile(
  input: CustomerProfileInput,
): CustomerFormErrors {
  const errors: CustomerFormErrors = {}

  const name = input.name.trim()
  if (!name) {
    errors.name = 'Customer name is required.'
  } else if (name.length < 2) {
    errors.name = 'Enter at least 2 characters for the customer name.'
  }

  const phone = input.phone.trim()
  if (!phone) {
    errors.phone = 'Phone number is required.'
  } else if (!extractIndianMobileDigits(phone)) {
    errors.phone =
      'Enter a valid 10-digit phone number (e.g. +91 98204 51212).'
  }

  const businessType = input.businessType.trim()
  if (!businessType) {
    errors.businessType = 'Business type is required.'
  } else if (businessType.length < 2) {
    errors.businessType = 'Enter at least 2 characters for business type.'
  }

  const city = input.city.trim()
  if (!city) {
    errors.city = 'City is required.'
  } else if (city.length < 2) {
    errors.city = 'Enter at least 2 characters for city.'
  }

  return errors
}

/**
 * Generates the next unique "CUST-XXX" ID without modifying existing IDs.
 */
export function generateNextCustomerId(
  existingCustomers: readonly CustomerRecord[],
): string {
  const existingIds = new Set(existingCustomers.map((customer) => customer.id))
  const maxNumericSuffix = existingCustomers.reduce((max, customer) => {
    const match = customer.id.match(/^CUST-(\d+)$/)
    if (!match) return max
    return Math.max(max, Number(match[1]))
  }, 100)

  let nextNumber = maxNumericSuffix + 1
  while (existingIds.has(`CUST-${nextNumber}`)) {
    nextNumber += 1
  }

  return `CUST-${nextNumber}`
}

/**
 * Creates a new demo customer with zero balance, Settled status, and empty history.
 */
export function createNewCustomerRecord(
  input: CustomerProfileInput,
  existingCustomers: readonly CustomerRecord[],
): CustomerRecord {
  return {
    id: generateNextCustomerId(existingCustomers),
    name: input.name.trim(),
    businessType: input.businessType.trim(),
    phone: formatIndianPhone(input.phone),
    city: input.city.trim(),
    outstandingAmount: 0,
    collectedThisWeek: 0,
    lastTransactionDate: '—',
    lastTransactionSummary: 'No transactions yet',
    dueInfo: 'All dues settled',
    status: 'Settled',
  }
}

/**
 * Updates editable profile fields only, preserving balance, status, and ledger history.
 */
export function updateCustomerProfileRecord(
  existing: CustomerRecord,
  input: CustomerProfileInput,
): CustomerRecord {
  return {
    ...existing,
    name: input.name.trim(),
    phone: formatIndianPhone(input.phone),
    businessType: input.businessType.trim(),
    city: input.city.trim(),
  }
}
