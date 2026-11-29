export type AuthProviderMode = 'demo'

export interface AuthSession {
  mode: AuthProviderMode
  displayName: string
  shopName: string
  enteredAt: string
}

/**
 * Auth service boundary for entering and exiting a workspace session.
 * Replace `demoAuthService` with Dinesh's confirmed auth provider later.
 */
export interface AuthService {
  enterDemoWorkspace: () => Promise<AuthSession>
  signOut: () => Promise<void>
}

export interface AuthContextValue {
  session: AuthSession | null
  isAuthenticated: boolean
  isBusy: boolean
  enterDemoWorkspace: () => Promise<AuthSession>
  signOut: () => Promise<void>
}
