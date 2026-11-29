import { ArrowLeftRight } from 'lucide-react'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from '../components/ui'

export function TransactionsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Review sales, purchases, and payment receipts across your daybook."
        badge={<Badge variant="navy">Daybook</Badge>}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-900">
              <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Transaction Ledger</CardTitle>
              <CardDescription>
                Route shell ready for daybook tables, payment method filters,
                and entry details.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-ink-secondary">
            Shared accounting types are available in{' '}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-navy-900">
              src/types/accounting.ts
            </code>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
