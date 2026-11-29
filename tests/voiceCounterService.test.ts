import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_FALLBACK_CUSTOMER,
  demoVoiceCounterService,
  extractCustomerName,
  parseVoiceTranscript,
} from '../src/services/voiceCounterService.ts'

test('extracts customer name from "Sold ... to <Name> for ... on credit"', () => {
  const result = parseVoiceTranscript(
    'Sold 5 bags of rice to Ramesh for 2500 rupees on credit.',
  )

  assert.equal(result.customerName, 'Ramesh')
  assert.equal(result.transactionType, 'Sale')
  assert.equal(result.paymentMethod, 'Credit')
  assert.equal(result.quantity, 5)
  assert.equal(result.totalAmount, 2500)
  assert.equal(result.unitPrice, 500)
})

test('extracts customer name from "Received ... from <Name> through UPI"', () => {
  const result = parseVoiceTranscript(
    'Received 1500 rupees from Suresh through UPI.',
  )

  assert.equal(result.customerName, 'Suresh')
  assert.equal(result.transactionType, 'Payment Received')
  assert.equal(result.paymentMethod, 'UPI')
  assert.equal(result.quantity, 1)
  assert.equal(result.totalAmount, 1500)
  assert.equal(result.unitPrice, 1500)
})

test('extracts leading customer name from "<Name> purchased ... for ..."', () => {
  const result = parseVoiceTranscript(
    'Ramesh purchased 3 items for 1200 rupees.',
  )

  assert.equal(result.customerName, 'Ramesh')
  assert.equal(result.transactionType, 'Sale')
  assert.equal(result.quantity, 3)
  assert.equal(result.totalAmount, 1200)
  assert.equal(result.unitPrice, 400)
})

test('extracts customer name from "Credit sale to <Name> for ..."', () => {
  const result = parseVoiceTranscript('Credit sale to Mahesh for 3500 rupees.')

  assert.equal(result.customerName, 'Mahesh')
  assert.equal(result.transactionType, 'Sale')
  assert.equal(result.paymentMethod, 'Credit')
  assert.equal(result.totalAmount, 3500)
})

test('supports multi-word shop names and lowercase edited transcripts', () => {
  const shopResult = parseVoiceTranscript(
    'Received 18,500 rupees from Patel Agro Traders via UPI.',
  )
  assert.equal(shopResult.customerName, 'Patel Agro Traders')
  assert.equal(shopResult.totalAmount, 18500)

  const lowercaseEdited = parseVoiceTranscript(
    'sold 4 boxes of tea to anil kumar for 1600 rupees on credit',
  )
  assert.equal(lowercaseEdited.customerName, 'Anil Kumar')
  assert.equal(lowercaseEdited.quantity, 4)
  assert.equal(lowercaseEdited.totalAmount, 1600)
  assert.equal(lowercaseEdited.unitPrice, 400)
})

test('falls back to "Walk-in customer" only when no customer name is present', () => {
  const noCustomer = parseVoiceTranscript(
    'Sold 2 bags of sugar for 1800 rupees in cash.',
  )
  assert.equal(noCustomer.customerName, DEFAULT_FALLBACK_CUSTOMER)
  assert.equal(noCustomer.customerName, 'Walk-in customer')

  const expense = parseVoiceTranscript('Paid 500 rupees for transport in cash.')
  assert.equal(expense.customerName, 'Walk-in customer')
  assert.equal(expense.transactionType, 'Expense')

  const empty = extractCustomerName('   ')
  assert.equal(empty.customerName, 'Walk-in customer')
  assert.equal(empty.source, 'fallback')
})

test('demoVoiceCounterService.parseTranscript resolves edited transcript asynchronously', async () => {
  const draft = await demoVoiceCounterService.parseTranscript(
    'Credit sale to Mahesh for 3500 rupees.',
  )

  assert.equal(draft.customerName, 'Mahesh')
  assert.equal(draft.paymentMethod, 'Credit')
  assert.equal(draft.totalAmount, 3500)
})
