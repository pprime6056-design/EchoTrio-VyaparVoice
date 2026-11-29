import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from '../../hooks/authContext'
import { demoAuthService } from '../../services'
import type { AuthContextValue, AuthService, AuthSession } from '../../types'

export interface AuthProviderProps {
  children: ReactNode
  authService?: AuthService
}

export function AuthProvider({
  children,
  authService = demoAuthService,
}: AuthProviderProps) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const enterDemoWorkspace = useCallback(async (): Promise<AuthSession> => {
    setIsBusy(true)
    try {
      const nextSession = await authService.enterDemoWorkspace()
      setSession(nextSession)
      return nextSession
    } finally {
      setIsBusy(false)
    }
  }, [authService])

  const signOut = useCallback(async (): Promise<void> => {
    setIsBusy(true)
    try {
      await authService.signOut()
      setSession(null)
    } finally {
      setIsBusy(false)
    }
  }, [authService])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      isBusy,
      enterDemoWorkspace,
      signOut,
    }),
    [session, isBusy, enterDemoWorkspace, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
