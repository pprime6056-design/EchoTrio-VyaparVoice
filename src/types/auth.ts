export type AuthProviderMode = 'demo' | 'supabase'

export interface AuthSession {
  mode: AuthProviderMode
  displayName: string
  shopName: string
  enteredAt: string
  userId?: string
  email?: string
  shopId?: string
}

/** Kept for the existing demo authentication service and tests. */
export interface AuthService {
  enterDemoWorkspace: () => Promise<AuthSession>
  signOut: () => Promise<void>
}

export interface AuthContextValue {
  session: AuthSession | null
  isAuthenticated: boolean
  isBusy: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (
    email: string,
    password: string,
    displayName: string,
    shopName: string,
  ) => Promise<boolean>
  signOut: () => Promise<void>
}
