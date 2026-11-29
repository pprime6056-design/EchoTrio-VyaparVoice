import assert from 'node:assert/strict'
import test from 'node:test'
import { TRANSACTIONS_DATA } from '../src/data/transactions.ts'
import {
  computeTransactionSummary,
  computeTransactionTypeCounts,
  filterTransactions,
} from '../src/services/transactions.ts'
import { createDemoTransactionsService } from '../src/services/transactionsService.ts'

test('demo TransactionsService loads cloned read-only records aligned with existing IDs', async () => {
  const service = createDemoTransactionsService({ latencyMs: 0 })
  const loaded = await service.listTransactions()

  assert.equal(loaded.length, TRANSACTIONS_DATA.length)
  assert.deepEqual(
    loaded.map((record) => record.id),
    TRANSACTIONS_DATA.map((record) => record.id),
  )

  // Mutating returned array/records must not affect subsequent reads
  loaded[0].partyName = 'Mutated Party'
  loaded.pop()

  const reloaded = await service.listTransactions()
  assert.equal(reloaded.length, TRANSACTIONS_DATA.length)
  assert.equal(reloaded[0].partyName, 'Sharma Kirana Store')
})

test('loaded records cover Sale, Credit Sale, Payment, and Expense entries', async () => {
  const service = createDemoTransactionsService({ latencyMs: 0 })
  const loaded = await service.listTransactions()
  const counts = computeTransactionTypeCounts(loaded)

  assert.equal(counts.All, loaded.length)
  assert.ok(counts.Sale > 0)
  assert.ok(counts['Credit Sale'] > 0)
  assert.ok(counts.Payment > 0)
  assert.ok(counts.Expense > 0)
})

test('filterTransactions filters loaded records by date period, type, and search query', async () => {
  const service = createDemoTransactionsService({ latencyMs: 0 })
  const loaded = await service.listTransactions()

  const todayCreditSales = filterTransactions(loaded, {
    searchQuery: '',
    period: 'today',
    typeFilter: 'Credit Sale',
  })

  assert.equal(todayCreditSales.length, 1)
  assert.equal(todayCreditSales[0].id, 'VV-2487')
  assert.equal(todayCreditSales[0].partyName, 'Mehta Wholesale Depot')

  const searchById = filterTransactions(loaded, {
    searchQuery: 'VV-2484',
    period: 'all',
    typeFilter: 'All',
  })
  assert.equal(searchById.length, 1)
  assert.equal(searchById[0].partyName, 'Kulkarni Hardware')

  const yesterdayRecords = filterTransactions(loaded, {
    searchQuery: '',
    period: 'yesterday',
    typeFilter: 'All',
  })
  assert.equal(yesterdayRecords.length, 3)

  const emptySearch = filterTransactions(loaded, {
    searchQuery: 'nonexistent-party-xyz',
    period: 'all',
    typeFilter: 'All',
  })
  assert.equal(emptySearch.length, 0)
})

test('computeTransactionSummary computes category totals consistently from loaded records', async () => {
  const service = createDemoTransactionsService({ latencyMs: 0 })
  const loaded = await service.listTransactions()
  const todayRecords = filterTransactions(loaded, {
    searchQuery: '',
    period: 'today',
    typeFilter: 'All',
  })
  const summary = computeTransactionSummary(todayRecords)

  assert.equal(summary.totalCount, 4)
  assert.equal(summary.salesTotal, 14650)
  assert.equal(summary.creditSalesTotal, 9800)
  assert.equal(summary.paymentsTotal, 18500)
  assert.equal(summary.expensesTotal, 3200)
})
