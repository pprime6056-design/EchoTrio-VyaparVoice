import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CUSTOMERS_DATA,
  getCustomerLedgerEntries,
} from '../src/data/customers.ts'
import {
  createNewCustomerRecord,
  formatIndianPhone,
  generateNextCustomerId,
  updateCustomerProfileRecord,
  validateCustomerProfile,
} from '../src/services/customerProfile.ts'

test('validateCustomerProfile rejects empty required fields and invalid phone numbers', () => {
  const emptyErrors = validateCustomerProfile({
    name: '   ',
    phone: '',
    businessType: ' ',
    city: '',
  })

  assert.equal(emptyErrors.name, 'Customer name is required.')
  assert.equal(emptyErrors.phone, 'Phone number is required.')
  assert.equal(emptyErrors.businessType, 'Business type is required.')
  assert.equal(emptyErrors.city, 'City is required.')

  const invalidPhoneErrors = validateCustomerProfile({
    name: 'Deshmukh Stores',
    phone: '12345abc',
    businessType: 'Grocery',
    city: 'Pune',
  })

  assert.ok(invalidPhoneErrors.phone)
  assert.equal(invalidPhoneErrors.name, undefined)
  assert.equal(invalidPhoneErrors.businessType, undefined)
  assert.equal(invalidPhoneErrors.city, undefined)
})

test('validateCustomerProfile accepts valid 10-digit and +91 phone inputs', () => {
  const plainDigits = validateCustomerProfile({
    name: 'Deshmukh Stores',
    phone: '9820451212',
    businessType: 'Grocery',
    city: 'Pune',
  })
  assert.deepEqual(plainDigits, {})

  const prefixedDigits = validateCustomerProfile({
    name: 'Deshmukh Stores',
    phone: '+91 98204 51212',
    businessType: 'Grocery',
    city: 'Pune',
  })
  assert.deepEqual(prefixedDigits, {})
  assert.equal(formatIndianPhone('09820451212'), '+91 98204 51212')
})

test('createNewCustomerRecord generates unique ID and enforces zero balance, Settled status, and empty ledger', () => {
  const nextId = generateNextCustomerId(CUSTOMERS_DATA)
  assert.equal(nextId, 'CUST-110')
  assert.equal(
    CUSTOMERS_DATA.some((customer) => customer.id === nextId),
    false,
  )

  const created = createNewCustomerRecord(
    {
      name: '  Deshmukh Kirana Stores  ',
      phone: '9820451212',
      businessType: ' Grocery & Staples ',
      city: ' Pune ',
    },
    CUSTOMERS_DATA,
  )

  assert.equal(created.id, 'CUST-110')
  assert.equal(created.name, 'Deshmukh Kirana Stores')
  assert.equal(created.phone, '+91 98204 51212')
  assert.equal(created.businessType, 'Grocery & Staples')
  assert.equal(created.city, 'Pune')
  assert.equal(created.outstandingAmount, 0)
  assert.equal(created.collectedThisWeek, 0)
  assert.equal(created.status, 'Settled')
  assert.equal(created.lastTransactionDate, '—')
  assert.equal(created.lastTransactionSummary, 'No transactions yet')
  assert.deepEqual(getCustomerLedgerEntries(created.id), [])

  const secondId = generateNextCustomerId([...CUSTOMERS_DATA, created])
  assert.equal(secondId, 'CUST-111')
})

test('updateCustomerProfileRecord updates only profile fields and preserves balance, status, and ledger', () => {
  const existing = CUSTOMERS_DATA[0]
  const existingLedgerBefore = getCustomerLedgerEntries(existing.id)

  const updated = updateCustomerProfileRecord(existing, {
    name: 'Ramesh Provision & Supermart',
    phone: '9820499999',
    businessType: 'Supermarket & Grocery',
    city: 'Mumbai',
  })

  assert.equal(updated.id, existing.id)
  assert.equal(updated.name, 'Ramesh Provision & Supermart')
  assert.equal(updated.phone, '+91 98204 99999')
  assert.equal(updated.businessType, 'Supermarket & Grocery')
  assert.equal(updated.city, 'Mumbai')

  // Accounting fields remain untouched
  assert.equal(updated.outstandingAmount, existing.outstandingAmount)
  assert.equal(updated.collectedThisWeek, existing.collectedThisWeek)
  assert.equal(updated.status, existing.status)
  assert.equal(updated.dueInfo, existing.dueInfo)
  assert.equal(updated.lastTransactionDate, existing.lastTransactionDate)
  assert.equal(updated.lastTransactionSummary, existing.lastTransactionSummary)
  assert.deepEqual(getCustomerLedgerEntries(updated.id), existingLedgerBefore)
})
