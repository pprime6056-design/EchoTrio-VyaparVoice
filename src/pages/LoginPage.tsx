import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui'
import { useAuth, useDocumentTitle } from '../hooks'
import { AuthLayout } from '../layouts/AuthLayout'
import { resolvePostAuthRedirect } from '../services'

export function LoginPage() {
  useDocumentTitle('Sign In')
  const { signIn, enterDemo, isBusy, isSupabaseConfigured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTarget = resolvePostAuthRedirect(location.state)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    try {
      await signIn(email, password)
      navigate(redirectTarget, { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign in.')
    }
  }

  const handleDemo = async () => {
    setError(null)
    await enterDemo()
    navigate(redirectTarget, { replace: true })
  }

  return (
    <AuthLayout>
      <Card className="overflow-hidden shadow-elevated">
        <div className="h-1 w-full bg-navy-900" aria-hidden="true" />
        <CardHeader className="space-y-2 pb-4">
          <CardTitle className="text-lg">Sign in to VyaparVoice</CardTitle>
          <CardDescription>Use your registered shopkeeper account.</CardDescription>
        </CardHeader>
        <CardContent>
          {!isSupabaseConfigured ? (
            <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              Supabase key not set — account sign-in is disabled. Use the demo workspace below to explore every feature with sample data.
            </p>
          ) : null}
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="text-xs font-semibold">Email</label>
              <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-xs font-semibold">Password</label>
              <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" />
            </div>
            {error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p> : null}
            <Button type="submit" disabled={isBusy || !isSupabaseConfigured} className="w-full">
              {isBusy ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 space-y-2">
            <Button type="button" variant="outline" className="w-full" onClick={() => void handleDemo()}>
              Explore Demo Workspace
            </Button>
            <p className="text-center text-[11px] text-ink-secondary">No account or API keys needed. Demo data stays in your browser.</p>
          </div>
          <p className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-secondary">
            New shopkeeper? <Link to="/signup" className="font-semibold text-navy-900 underline">Create an account</Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
