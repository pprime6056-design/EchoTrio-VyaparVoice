import type { AuthService, AuthSession } from '../types/index.ts'

export function createDemoSession(now: Date = new Date()): AuthSession {
  return {
    mode: 'demo',
    displayName: 'Anand (Demo)',
    shopName: 'Anand General & Kirana Store',
    enteredAt: now.toISOString(),
  }
}

/**
 * Resolves a safe in-app redirect path after entering the workspace.
 * Falls back to "/" for missing, external, or auth-route targets.
 */
export function resolvePostAuthRedirect(locationState: unknown): string {
  if (
    !locationState ||
    typeof locationState !== 'object' ||
    !('from' in locationState)
  ) {
    return '/'
  }

  const rawFrom = (locationState as { from?: unknown }).from
  if (typeof rawFrom !== 'string') {
    return '/'
  }

  const trimmed = rawFrom.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed === '/login' ||
    trimmed === '/signup'
  ) {
    return '/'
  }

  return trimmed
}

/**
 * In-memory demo auth provider. Does not store credentials, tokens, or call a backend.
 */
export const demoAuthService: AuthService = {
  async enterDemoWorkspace(): Promise<AuthSession> {
    return createDemoSession()
  },

  async signOut(): Promise<void> {
    return undefined
  },
}
