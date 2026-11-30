import { AlertCircle, Info, Loader2, UserPlus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CustomerDetailDrawer,
  CustomerDirectoryCard,
  CustomerFormModal,
  CustomerKpiCards,
} from '../components/customers'
import { Badge, Button, Card, CardContent, PageHeader } from '../components/ui'
import { demoCustomersService } from '../services'
import { createSupabaseCustomersService } from '../services/supabaseCustomersService'
import { useAuth } from '../hooks'
import type {
  CustomerFilterStatus,
  CustomerFormMode,
  CustomerLedgerEntry,
  CustomerProfileInput,
  CustomerRecord,
  CustomerStatusCounts,
  CustomersService,
} from '../types'

export interface CustomersPageProps {
  service?: CustomersService
}

function normalizePhoneDigits(value: string): string {
  return value.replace(/[\s\-+()]/g, '').toLowerCase()
}

type FormModalState =
  | { mode: 'add'; customer?: null }
  | { mode: 'edit'; customer: CustomerRecord }
  | null

export function CustomersPage({ service: providedService }: CustomersPageProps) {
  const { session } = useAuth()
  const service = useMemo(
    () =>
      providedService ??
      (session?.shopId
        ? createSupabaseCustomersService(session.shopId)
        : demoCustomersService),
    [providedService, session],
  )
  const [customers, setCustomers] = useState<CustomerRecord[]>([])
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true)
  const [customersError, setCustomersError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedStatus, setSelectedStatus] =
    useState<CustomerFilterStatus>('All')

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null,
  )
  const [selectedLedgerEntries, setSelectedLedgerEntries] = useState<
    readonly CustomerLedgerEntry[]
  >([])
  const [isLoadingLedger, setIsLoadingLedger] = useState(false)
  const [ledgerError, setLedgerError] = useState<string | null>(null)

  const [formModalState, setFormModalState] = useState<FormModalState>(null)
  const [isSubmittingForm, setIsSubmittingForm] = useState(false)
  const [formSubmitError, setFormSubmitError] = useState<string | null>(null)
  const [demoNotice, setDemoNotice] = useState<string | null>(null)

  const isMountedRef = useRef(true)
  const ledgerRequestIdRef = useRef(0)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadInitialCustomers = async () => {
      try {
        const loadedCustomers = await service.listCustomers()
        if (cancelled) return
        setCustomers(loadedCustomers)
        setCustomersError(null)
      } catch (error) {
        if (cancelled) return
        setCustomersError(
          error instanceof Error
            ? error.message
            : 'Unable to load customer directory.',
        )
      } finally {
        if (!cancelled) {
          setIsLoadingCustomers(false)
        }
      }
    }

    void loadInitialCustomers()

    return () => {
      cancelled = true
    }
  }, [service])

  const handleRetryLoadCustomers = async () => {
    setIsLoadingCustomers(true)
    setCustomersError(null)

    try {
      const loadedCustomers = await service.listCustomers()
      if (!isMountedRef.current) return
      setCustomers(loadedCustomers)
    } catch (error) {
      if (!isMountedRef.current) return
      setCustomersError(
        error instanceof Error
          ? error.message
          : 'Unable to load customer directory.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsLoadingCustomers(false)
      }
    }
  }

  const loadLedgerForCustomer = async (customerId: string) => {
    ledgerRequestIdRef.current += 1
    const requestId = ledgerRequestIdRef.current

    setIsLoadingLedger(true)
    setLedgerError(null)
    setSelectedLedgerEntries([])

    try {
      const entries = await service.listLedgerEntries(customerId)
      if (!isMountedRef.current || requestId !== ledgerRequestIdRef.current) {
        return
      }
      setSelectedLedgerEntries(entries)
    } catch (error) {
      if (!isMountedRef.current || requestId !== ledgerRequestIdRef.current) {
        return
      }
      setLedgerError(
        error instanceof Error
          ? error.message
          : 'Unable to load ledger entries.',
      )
    } finally {
      if (isMountedRef.current && requestId === ledgerRequestIdRef.current) {
        setIsLoadingLedger(false)
      }
    }
  }

  const handleSelectCustomer = (customer: CustomerRecord) => {
    setSelectedCustomerId(customer.id)
    void loadLedgerForCustomer(customer.id)
  }

  const handleCloseDrawer = () => {
    ledgerRequestIdRef.current += 1
    setSelectedCustomerId(null)
    setSelectedLedgerEntries([])
    setIsLoadingLedger(false)
    setLedgerError(null)
  }

  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerId) return null
    return (
      customers.find((customer) => customer.id === selectedCustomerId) ?? null
    )
  }, [customers, selectedCustomerId])

  const searchMatchedCustomers = useMemo(() => {
    const trimmedQuery = searchQuery.trim().toLowerCase()
    if (!trimmedQuery) {
      return customers
    }

    const phoneQuery = normalizePhoneDigits(trimmedQuery)

    return customers.filter((customer) => {
      const nameMatch = customer.name.toLowerCase().includes(trimmedQuery)
      const phoneMatch =
        phoneQuery.length > 0 &&
        normalizePhoneDigits(customer.phone).includes(phoneQuery)

      return nameMatch || phoneMatch
    })
  }, [customers, searchQuery])

  const statusCounts = useMemo<CustomerStatusCounts>(() => {
    return searchMatchedCustomers.reduce<CustomerStatusCounts>(
      (counts, customer) => {
        counts.All += 1
        counts[customer.status] += 1
        return counts
      },
      { All: 0, Overdue: 0, Pending: 0, Settled: 0 },
    )
  }, [searchMatchedCustomers])

  const filteredCustomers = useMemo(() => {
    if (selectedStatus === 'All') {
      return searchMatchedCustomers
    }
    return searchMatchedCustomers.filter(
      (customer) => customer.status === selectedStatus,
    )
  }, [searchMatchedCustomers, selectedStatus])

  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedStatus('All')
  }

  const handleOpenAddModal = () => {
    setFormSubmitError(null)
    setFormModalState({ mode: 'add' })
  }

  const handleOpenEditModal = (customer: CustomerRecord) => {
    setFormSubmitError(null)
    setFormModalState({ mode: 'edit', customer })
  }

  const handleCloseFormModal = () => {
    if (isSubmittingForm) return
    setFormSubmitError(null)
    setFormModalState(null)
  }

  const handleFormSubmit = async (values: CustomerProfileInput) => {
    if (!formModalState || isSubmittingForm) return

    setIsSubmittingForm(true)
    setFormSubmitError(null)

    try {
      if (formModalState.mode === 'add') {
        const created = await service.addCustomer(values)
        if (!isMountedRef.current) return
        setCustomers((prev) => [created, ...prev])
        setDemoNotice(
          `Saved ${created.name} to your shop's customer directory.`,
        )
        setFormModalState(null)
        return
      }

      const targetId = formModalState.customer.id
      const updated = await service.updateCustomerProfile(targetId, values)
      if (!isMountedRef.current) return
      setCustomers((prev) =>
        prev.map((customer) =>
          customer.id === targetId ? updated : customer,
        ),
      )
      setDemoNotice(
        `Updated ${updated.name} in your shop's customer directory.`,
      )
      setFormModalState(null)
    } catch (error) {
      if (!isMountedRef.current) return
      setFormSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to save customer profile.',
      )
    } finally {
      if (isMountedRef.current) {
        setIsSubmittingForm(false)
      }
    }
  }

  const activeFormMode: CustomerFormMode = formModalState?.mode ?? 'add'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage your shop's customer profiles, credit receivables, and party ledgers."
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="navy">Party Ledger</Badge>
            {service === demoCustomersService ? <Badge variant="amber">Demo Mode</Badge> : <Badge variant="navy">Live Database</Badge>}
          </div>
        }
        actions={
          <Button
            variant="accent"
            size="md"
            disabled={isLoadingCustomers || Boolean(customersError)}
            onClick={handleOpenAddModal}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Add Customer</span>
          </Button>
        }
      />

      {demoNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900"
        >
          <div className="flex items-start gap-2.5">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{demoNotice}</p>
          </div>
          <button
            type="button"
            onClick={() => setDemoNotice(null)}
            aria-label="Dismiss demo notice"
            className="shrink-0 cursor-pointer rounded p-1 text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {isLoadingCustomers ? (
        <>
          <section aria-label="Loading customer summary">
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

          <section aria-label="Loading customer directory">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <Loader2
                  className="h-7 w-7 animate-spin text-navy-700"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Loading customer directory...
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Loading your shop's customer records.
                </p>
              </CardContent>
            </Card>
          </section>
        </>
      ) : customersError ? (
        <section aria-label="Customer load error">
          <Card className="border-rose-200">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-ink-primary">
                Unable to load customers
              </h2>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                {customersError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  void handleRetryLoadCustomers()
                }}
                className="mt-4"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        </section>
      ) : (
        <>
          <section aria-label="Customer financial summary">
            <CustomerKpiCards customers={customers} />
          </section>

          <section aria-label="Customer directory">
            <CustomerDirectoryCard
              customers={filteredCustomers}
              totalCount={customers.length}
              searchQuery={searchQuery}
              selectedStatus={selectedStatus}
              selectedCustomerId={selectedCustomerId}
              statusCounts={statusCounts}
              onSearchChange={setSearchQuery}
              onStatusChange={setSelectedStatus}
              onSelectCustomer={handleSelectCustomer}
              onResetFilters={handleResetFilters}
            />
          </section>
        </>
      )}

      <CustomerDetailDrawer
        customer={selectedCustomer}
        ledgerEntries={selectedLedgerEntries}
        isLoadingLedger={isLoadingLedger}
        ledgerError={ledgerError}
        onRetryLedger={() => {
          if (selectedCustomerId) {
            void loadLedgerForCustomer(selectedCustomerId)
          }
        }}
        isChildDialogOpen={formModalState !== null}
        onEditProfile={handleOpenEditModal}
        onClose={handleCloseDrawer}
      />

      <CustomerFormModal
        isOpen={formModalState !== null}
        mode={activeFormMode}
        initialCustomer={
          formModalState?.mode === 'edit' ? formModalState.customer : null
        }
        isSubmitting={isSubmittingForm}
        submitError={formSubmitError}
        onClose={handleCloseFormModal}
        onSubmit={handleFormSubmit}
      />
    </div>
  )
}

