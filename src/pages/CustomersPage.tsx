import { Users } from 'lucide-react'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from '../components/ui'

export function CustomersPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage party ledgers, credit balances, and customer contact records."
        badge={<Badge variant="navy">Party Ledger</Badge>}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-900">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Customer Directory</CardTitle>
              <CardDescription>
                Route shell ready for customer search, receivable balances, and
                account statements.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-ink-secondary">
            Customer records and balance filters will be wired into this module.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
