import assert from 'node:assert/strict'
import test from 'node:test'
import { CUSTOMERS_DATA } from '../src/data/customers.ts'
import { createDemoCustomersService } from '../src/services/customersService.ts'

test('demo CustomersService lists initial customers and reconciling ledger entries', async () => {
  const service = createDemoCustomersService({ latencyMs: 0 })

  const list = await service.listCustomers()
  assert.equal(list.length, CUSTOMERS_DATA.length)
  assert.equal(list[0].id, CUSTOMERS_DATA[0].id)

  const ledger = await service.listLedgerEntries('CUST-101')
  assert.equal(ledger.length, 3)
  assert.equal(ledger[ledger.length - 1].balance, 34500)

  const emptyLedger = await service.listLedgerEntries('CUST-UNKNOWN')
  assert.deepEqual(emptyLedger, [])
})

test('demo CustomersService addCustomer adds unique ID with zero balance, Settled status, and empty ledger', async () => {
  const service = createDemoCustomersService({ latencyMs: 0 })

  const created = await service.addCustomer({
    name: 'Deshmukh Kirana Stores',
    phone: '09820451212',
    businessType: 'Grocery & Staples',
    city: 'Pune',
  })

  assert.equal(created.id, 'CUST-110')
  assert.equal(created.phone, '+91 98204 51212')
  assert.equal(created.outstandingAmount, 0)
  assert.equal(created.collectedThisWeek, 0)
  assert.equal(created.status, 'Settled')
  assert.equal(created.lastTransactionDate, '—')
  assert.equal(created.lastTransactionSummary, 'No transactions yet')

  const listAfterAdd = await service.listCustomers()
  assert.equal(listAfterAdd.length, CUSTOMERS_DATA.length + 1)
  assert.equal(listAfterAdd[0].id, 'CUST-110')

  const newCustomerLedger = await service.listLedgerEntries(created.id)
  assert.deepEqual(newCustomerLedger, [])
})

test('demo CustomersService updateCustomerProfile preserves ID, balance, status, and ledger', async () => {
  const service = createDemoCustomersService({ latencyMs: 0 })
  const initialList = await service.listCustomers()
  const original = initialList.find((customer) => customer.id === 'CUST-101')
  assert.ok(original)
  const originalLedger = await service.listLedgerEntries('CUST-101')

  const updated = await service.updateCustomerProfile('CUST-101', {
    name: 'Ramesh Supermart',
    phone: '+919820411111',
    businessType: 'Supermarket',
    city: 'Mumbai',
  })

  assert.equal(updated.id, 'CUST-101')
  assert.equal(updated.name, 'Ramesh Supermart')
  assert.equal(updated.phone, '+91 98204 11111')
  assert.equal(updated.businessType, 'Supermarket')
  assert.equal(updated.city, 'Mumbai')
  assert.equal(updated.outstandingAmount, original.outstandingAmount)
  assert.equal(updated.collectedThisWeek, original.collectedThisWeek)
  assert.equal(updated.status, original.status)
  assert.equal(updated.dueInfo, original.dueInfo)
  assert.equal(updated.lastTransactionDate, original.lastTransactionDate)
  assert.equal(
    updated.lastTransactionSummary,
    original.lastTransactionSummary,
  )

  const ledgerAfterEdit = await service.listLedgerEntries('CUST-101')
  assert.deepEqual(ledgerAfterEdit, originalLedger)
})

test('demo CustomersService rejects invalid inputs and unknown customer IDs', async () => {
  const service = createDemoCustomersService({ latencyMs: 0 })

  await assert.rejects(() =>
    service.addCustomer({
      name: '',
      phone: '9820451212',
      businessType: 'Grocery',
      city: 'Pune',
    }),
  )

  await assert.rejects(() =>
    service.updateCustomerProfile('CUST-999', {
      name: 'Missing Party',
      phone: '9820451212',
      businessType: 'Grocery',
      city: 'Pune',
    }),
  )
})
