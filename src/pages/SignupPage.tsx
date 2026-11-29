import { ArrowLeft, Clock, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui'
import { useDocumentTitle } from '../hooks'
import { AuthLayout } from '../layouts/AuthLayout'

export function SignupPage() {
  useDocumentTitle('Create Account')

  return (
    <AuthLayout>
      <Card className="overflow-hidden shadow-elevated">
        <div className="h-1 w-full bg-navy-900" aria-hidden="true" />

        <CardHeader className="space-y-2 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Create Shop Account</CardTitle>
            <Badge variant="amber">Coming Soon</Badge>
          </div>
          <CardDescription>
            Account registration will be enabled once authentication is
            configured.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="rounded-xl border border-navy-100 bg-navy-50/70 p-4 text-xs text-navy-900">
            <div className="flex items-start gap-2.5">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-navy-700"
                aria-hidden="true"
              />
              <div className="space-y-1.5 leading-relaxed">
                <p className="font-semibold">
                  Backend Authentication Not Connected
                </p>
                <p>
                  This frontend demo does not collect phone numbers, emails,
                  passwords, or personal credentials, and does not create user
                  accounts yet.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-4 text-xs text-ink-secondary">
            <div className="flex items-center gap-2 font-semibold text-ink-primary">
              <Clock
                className="h-3.5 w-3.5 shrink-0 text-navy-700"
                aria-hidden="true"
              />
              <span>Planned once auth is configured:</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 leading-relaxed">
              <li>Verified shopkeeper sign-up and sign-in flow</li>
              <li>Shop profile setup with persistent cloud ledger storage</li>
              <li>Authenticated access across all VyaparVoice modules</li>
            </ul>
          </div>

          <Link
            to="/login"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Login</span>
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
