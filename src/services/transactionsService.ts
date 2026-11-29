import { TRANSACTIONS_DATA } from '../data/transactions.ts'
import type { TransactionRecord, TransactionsService } from '../types/index.ts'

export interface DemoTransactionsServiceOptions {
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
 * Creates a read-only in-memory demo implementation of `TransactionsService`.
 * Returns cloned records from `TRANSACTIONS_DATA`.
 */
export function createDemoTransactionsService(
  options: DemoTransactionsServiceOptions = {},
): TransactionsService {
  const latencyMs = options.latencyMs ?? 160

  return {
    async listTransactions(): Promise<TransactionRecord[]> {
      await delay(latencyMs)
      return TRANSACTIONS_DATA.map((record) => ({ ...record }))
    },
  }
}

export const demoTransactionsService: TransactionsService =
  createDemoTransactionsService()
