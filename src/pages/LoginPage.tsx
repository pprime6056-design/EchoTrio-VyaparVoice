import { ArrowRight, CheckCircle2, Info, ShieldAlert } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui'
import { useAuth, useDocumentTitle } from '../hooks'
import { AuthLayout } from '../layouts/AuthLayout'
import { resolvePostAuthRedirect } from '../services'

export function LoginPage() {
  useDocumentTitle('Sign In')

  const { enterDemoWorkspace, isBusy } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const redirectTarget = resolvePostAuthRedirect(location.state)
  const wasRedirected = redirectTarget !== '/'

  const handleEnterDemo = async () => {
    await enterDemoWorkspace()
    navigate(redirectTarget, { replace: true })
  }

  return (
    <AuthLayout>
      <Card className="overflow-hidden shadow-elevated">
        <div className="h-1 w-full bg-navy-900" aria-hidden="true" />

        <CardHeader className="space-y-2 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Sign in to Workspace</CardTitle>
            <Badge variant="amber">Demo Access</Badge>
          </div>
          <CardDescription>
            Preview the VyaparVoice accounting workspace using an in-memory demo
            session.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {wasRedirected ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-navy-100 bg-navy-50/80 px-3.5 py-2.5 text-xs text-navy-900"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-navy-700"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                Enter the demo workspace to continue to{' '}
                <span className="font-mono font-semibold">{redirectTarget}</span>
                .
              </p>
            </div>
          ) : null}

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 text-xs text-amber-950/90">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div className="space-y-1 leading-relaxed">
                <p className="font-semibold text-amber-950">
                  Temporary In-Memory Demo Only
                </p>
                <p>
                  Backend authentication is not connected yet. Entering the demo
                  workspace does not verify credentials or store passwords/tokens,
                  and refreshing your browser resets the session.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5 text-xs text-ink-secondary">
            <p className="font-semibold text-ink-primary">
              Included in this demo session:
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>
                  Dashboard, Voice Counter, Customers, Transactions &amp;
                  Settings
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>Illustrative INR shop data (Anand General Store)</span>
              </li>
            </ul>
          </div>

          <Button
            type="button"
            variant="accent"
            size="lg"
            disabled={isBusy}
            onClick={() => {
              void handleEnterDemo()
            }}
            className="w-full"
          >
            <span>Enter Demo Workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <div className="border-t border-border pt-4 text-center text-xs text-ink-secondary">
            <span>New shopkeeper? </span>
            <Link
              to="/signup"
              className="font-semibold text-navy-900 underline-offset-4 hover:text-emerald-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700"
            >
              View account signup status
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
