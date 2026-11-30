
import { AlertCircle, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  TransactionHistoryCard,
  TransactionKpiCards,
} from '../components/transactions'
import { Badge, Button, Card, CardContent, PageHeader } from '../components/ui'
import {
  computeTransactionTypeCounts,
  demoTransactionsService,
  filterTransactions,
  matchesTransactionPeriod,
  matchesTransactionSearch,
} from '../services'
import { useAuth } from '../hooks'
import { createSupabaseTransactionsHistoryService } from '../services/supabaseTransactionsHistoryService'
import type {
  TransactionDatePeriod,
  TransactionRecord,
  TransactionsService,
  TransactionTypeFilter,
} from '../types'

export interface TransactionsPageProps {
  service?: TransactionsService
}

export function TransactionsPage({
  service: providedService,
}: TransactionsPageProps) {
  const { session } = useAuth()

  // Use Supabase when a shop session exists.
  // Otherwise, fall back to demo data.
  const supabaseShopId =
    session?.mode === 'supabase' ? session.shopId : undefined

  const service = useMemo(() => {
    if (providedService) {
      return providedService
    }

    if (supabaseShopId) {
      return createSupabaseTransactionsHistoryService(supabaseShopId)
    }

    return demoTransactionsService
  }, [providedService, supabaseShopId])

  const isDemoMode = service === demoTransactionsService

  const [transactions, setTransactions] = useState<TransactionRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPeriod, setSelectedPeriod] =
    useState<TransactionDatePeriod>('all')
  const [selectedType, setSelectedType] =
    useState<TransactionTypeFilter>('All')

  const isMountedRef = useRef(true)

  // Mounted-state tracking
  useEffect(() => {
    isMountedRef.current = true

    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Load transactions whenever the active service changes
  useEffect(() => {
    let cancelled = false

    const loadInitialTransactions = async () => {
      setIsLoading(true)
      setLoadError(null)

      try {
        const loaded = await service.listTransactions()

        if (cancelled) return

        setTransactions(loaded)
      } catch (error) {
        if (cancelled) return

        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load transaction history.',
        )
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadInitialTransactions()

    return () => {
      cancelled = true
    }
  }, [service])

  // Retry loading transactions
  const handleRetryLoad = async () => {
    setIsLoading(true)
    setLoadError(null)

    try {
      const loaded = await service.listTransactions()

      if (!isMountedRef.current) return

      setTransactions(loaded)
    } catch (error) {
      if (!isMountedRef.current) return

      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load transaction history.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false)
      }
    }
  }

  // Apply selected period
  const periodRecords = useMemo(() => {
    return transactions.filter((record) =>
      matchesTransactionPeriod(record, selectedPeriod),
    )
  }, [transactions, selectedPeriod])

  // Apply search
  const periodAndSearchRecords = useMemo(() => {
    return periodRecords.filter((record) =>
      matchesTransactionSearch(record, searchQuery),
    )
  }, [periodRecords, searchQuery])

  // Calculate transaction type counts
  const typeCounts = useMemo(() => {
    return computeTransactionTypeCounts(periodAndSearchRecords)
  }, [periodAndSearchRecords])

  // Apply all filters
  const filteredRecords = useMemo(() => {
    return filterTransactions(transactions, {
      searchQuery,
      period: selectedPeriod,
      typeFilter: selectedType,
    })
  }, [transactions, searchQuery, selectedPeriod, selectedType])

  // Reset filters
  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedPeriod('all')
    setSelectedType('All')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description={
          isDemoMode
            ? 'Review illustrative sales, credit sales, collections, and shop expenses.'
            : 'Review your shop sales, credit sales, collections, and expenses.'
        }
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="navy">Daybook</Badge>

            {isDemoMode ? (
              <Badge variant="amber">Demo Mode</Badge>
            ) : (
              <Badge variant="emerald">Live Database</Badge>
            )}
          </div>
        }
      />

      {/* Loading state */}
      {isLoading ? (
        <>
          <section aria-label="Loading transaction summary totals">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((slot) => (
                <Card key={slot} className="p-5">
                  <div className="animate-pulse space-y-3">
                    <div className="h-3 w-28 rounded bg-surface-muted" />
                    <div className="h-7 w-24 rounded bg-surface-muted" />
                    <div className="h-4 w-36 rounded bg-surface-muted" />
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section aria-label="Loading transaction history">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <Loader2
                  className="h-7 w-7 animate-spin text-navy-700"
                  aria-hidden="true"
                />

                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Loading transaction history...
                </p>

                <p className="mt-1 text-xs text-ink-muted">
                  Fetching your shop transactions.
                </p>
              </CardContent>
            </Card>
          </section>
        </>
      ) : loadError ? (
        /* Error state */
        <section aria-label="Transactions load error">
          <Card className="border-rose-200">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                <AlertCircle
                  className="h-5 w-5"
                  aria-hidden="true"
                />
              </div>

              <h2 className="mt-3 text-base font-semibold text-ink-primary">
                Unable to load transactions
              </h2>

              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                {loadError}
              </p>

              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  void handleRetryLoad()
                }}
                className="mt-4"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        </section>
      ) : (
        /* Transaction data */
        <>
          <section aria-label="Transaction summary totals">
            <TransactionKpiCards
              records={periodRecords}
              period={selectedPeriod}
            />
          </section>

          <section aria-label="Transaction history">
            <TransactionHistoryCard
              records={filteredRecords}
              totalCount={transactions.length}
              searchQuery={searchQuery}
              selectedPeriod={selectedPeriod}
              selectedType={selectedType}
              typeCounts={typeCounts}
              onSearchChange={setSearchQuery}
              onPeriodChange={setSelectedPeriod}
              onTypeChange={setSelectedType}
              onResetFilters={handleResetFilters}
            />
          </section>
        </>
      )}
    </div>
  )
}
