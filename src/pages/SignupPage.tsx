import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui'
import { useAuth, useDocumentTitle } from '../hooks'
import { AuthLayout } from '../layouts/AuthLayout'

export function SignupPage() {
  useDocumentTitle('Create Account')
  const { signUp, enterDemo, isBusy, isSupabaseConfigured } = useAuth()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState('')
  const [shopName, setShopName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    try {
      const signedIn = await signUp(email, password, displayName, shopName)
      if (signedIn) {
        navigate('/', { replace: true })
      } else {
        setNotice('Account created. Check your email to confirm it, then sign in. Your shop will be created at first sign-in.')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create account.')
    }
  }

  const handleDemo = async () => {
    setError(null)
    await enterDemo()
    navigate('/', { replace: true })
  }

  return (
    <AuthLayout>
      <Card className="overflow-hidden shadow-elevated">
        <div className="h-1 w-full bg-navy-900" aria-hidden="true" />
        <CardHeader className="space-y-2 pb-4">
          <CardTitle className="text-lg">Create Shop Account</CardTitle>
          <CardDescription>Register your account and business workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          {!isSupabaseConfigured ? (
            <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              Supabase key not set — account sign-in is disabled. Use the demo workspace below to explore every feature with sample data.
            </p>
          ) : null}
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="signup-name" className="text-xs font-semibold">Your name</label>
              <input id="signup-name" required minLength={2} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="signup-shop" className="text-xs font-semibold">Shop name</label>
              <input id="signup-shop" required minLength={1} maxLength={120} value={shopName} onChange={(event) => setShopName(event.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="signup-email" className="text-xs font-semibold">Email</label>
              <input id="signup-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="signup-password" className="text-xs font-semibold">Password (minimum 8 characters)</label>
              <input id="signup-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" />
            </div>
            {error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p> : null}
            {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p> : null}
            <Button type="submit" disabled={isBusy || !isSupabaseConfigured} className="w-full">
              {isBusy ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>
          <div className="mt-4 space-y-2">
            <Button type="button" variant="outline" className="w-full" onClick={() => void handleDemo()}>
              Explore Demo Workspace
            </Button>
            <p className="text-center text-[11px] text-ink-secondary">No account or API keys needed. Demo data stays in your browser.</p>
          </div>
          <p className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-secondary">
            Already registered? <Link to="/login" className="font-semibold text-navy-900 underline">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
