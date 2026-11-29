import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CUSTOMERS_DATA,
  getCustomerLedgerEntries,
} from '../src/data/customers.ts'

test('every customer ledger reconciles running balance and closing outstanding amount', () => {
  for (const customer of CUSTOMERS_DATA) {
    const entries = getCustomerLedgerEntries(customer.id)
    assert.ok(
      entries.length > 0,
      `Expected ledger entries for ${customer.id} (${customer.name})`,
    )

    let runningBalance = 0
    for (const entry of entries) {
      assert.equal(entry.customerId, customer.id)
      runningBalance = runningBalance + entry.debit - entry.credit
      assert.equal(
        entry.balance,
        runningBalance,
        `Running balance mismatch at ${entry.id}`,
      )
    }

    assert.equal(
      runningBalance,
      customer.outstandingAmount,
      `Closing ledger balance for ${customer.id} must equal outstandingAmount`,
    )
  }
})

test('getCustomerLedgerEntries returns empty array when entries are unavailable', () => {
  const entries = getCustomerLedgerEntries('CUST-UNKNOWN')
  assert.deepEqual(entries, [])
})
