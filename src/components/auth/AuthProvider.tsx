import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from '../../hooks/authContext'
import {
  isSupabaseConfigured,
  supabase,
  SUPABASE_NOT_CONFIGURED_MESSAGE,
} from '../../lib/supabase'
import { demoAuthService } from '../../services/authService'
import type { AuthContextValue, AuthSession } from '../../types'

export interface AuthProviderProps {
  children: ReactNode
}

function getDisplayName(user: User): string {
  const metadataName = user.user_metadata?.full_name
  if (typeof metadataName === 'string' && metadataName.trim()) {
    return metadataName.trim()
  }
  return user.email ?? 'Shop Owner'
}

const DEMO_SESSION_KEY = 'vyaparvoice.demoSession'

/** Restores the demo workspace across page refreshes in the same tab. */
function readStoredDemoSession(): AuthSession | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    return parsed?.mode === 'demo' ? parsed : null
  } catch {
    return null
  }
}

function storeDemoSession(value: AuthSession | null): void {
  try {
    if (value) window.sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(value))
    else window.sessionStorage.removeItem(DEMO_SESSION_KEY)
  } catch {
    // Storage may be blocked (private mode); demo still works for this page view.
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [session, setSession] = useState<AuthSession | null>(readStoredDemoSession)
  const [isBusy, setIsBusy] = useState(isSupabaseConfigured)
  const workspaceTasks = useRef(new Map<string, Promise<AuthSession>>())

  const loadWorkspace = useCallback(async (user: User): Promise<AuthSession> => {
    const existingTask = workspaceTasks.current.get(user.id)
    if (existingTask) return existingTask

    const task = (async (): Promise<AuthSession> => {
      const { data: membership, error: membershipError } = await supabase
        .from('shop_members')
        .select('shop_id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle()

      if (membershipError) throw membershipError

      let shopId = membership?.shop_id as string | undefined

      if (!shopId) {
        const metadataShopName = user.user_metadata?.shop_name
        const shopName =
          typeof metadataShopName === 'string' && metadataShopName.trim()
            ? metadataShopName.trim()
            : `${getDisplayName(user)}'s Shop`

        const { data, error } = await supabase.rpc('create_shop', {
          p_shop_name: shopName,
        })

        if (error) throw error

        const created = Array.isArray(data) ? data[0] : data
        shopId = created?.shop_id

        if (!shopId) {
          throw new Error('Shop creation did not return a shop ID.')
        }
      }

      const { data: shop, error: shopError } = await supabase
        .from('shops')
        .select('id, name')
        .eq('id', shopId)
        .single()

      if (shopError) throw shopError

      return {
        mode: 'supabase',
        userId: user.id,
        email: user.email ?? '',
        displayName: getDisplayName(user),
        shopId: shop.id,
        shopName: shop.name,
        enteredAt: new Date().toISOString(),
      }
    })()

    workspaceTasks.current.set(user.id, task)

    try {
      return await task
    } finally {
      if (workspaceTasks.current.get(user.id) === task) {
        workspaceTasks.current.delete(user.id)
      }
    }
  }, [])

  useEffect(() => {
    // No Supabase keys: skip auth listeners entirely and stay in demo-capable mode.
    if (!isSupabaseConfigured) return

    let active = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      const nextUser = nextSession?.user ?? null
      setAuthUser(nextUser)
      if (!nextUser) {
        // Keep an active demo workspace when no Supabase user is signed in.
        setSession((current) => (current?.mode === 'demo' ? current : null))
        setIsBusy(false)
      } else {
        setIsBusy(true)
      }
    })

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        setSession(null)
        setIsBusy(false)
        return
      }
      setAuthUser(data.session?.user ?? null)
      if (!data.session) setIsBusy(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authUser) return

    let active = true

    void loadWorkspace(authUser)
      .then((workspace) => {
        if (active) {
          storeDemoSession(null)
          setSession(workspace)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSession(null)
          console.error('Unable to load shop workspace:', error)
        }
      })
      .finally(() => {
        if (active) setIsBusy(false)
      })

    return () => {
      active = false
    }
  }, [authUser, loadWorkspace])

  const signIn = useCallback(
    async (email: string, password: string): Promise<void> => {
      if (!isSupabaseConfigured) throw new Error(SUPABASE_NOT_CONFIGURED_MESSAGE)
      setIsBusy(true)
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) throw error
        if (!data.user) throw new Error('Sign-in did not return a user.')

        setAuthUser(data.user)
        const workspace = await loadWorkspace(data.user)
        setSession(workspace)
      } catch (error) {
        setSession(null)
        throw error
      } finally {
        setIsBusy(false)
      }
    },
    [loadWorkspace],
  )

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      displayName: string,
      shopName: string,
    ): Promise<boolean> => {
      if (!isSupabaseConfigured) throw new Error(SUPABASE_NOT_CONFIGURED_MESSAGE)
      setIsBusy(true)
      try {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: displayName.trim(),
              shop_name: shopName.trim(),
            },
          },
        })

        if (error) throw error

        if (data.session && data.user) {
          setAuthUser(data.user)
          const workspace = await loadWorkspace(data.user)
          setSession(workspace)
          return true
        }

        return false
      } finally {
        setIsBusy(false)
      }
    },
    [loadWorkspace],
  )

  const enterDemo = useCallback(async (): Promise<void> => {
    const demoSession = await demoAuthService.enterDemoWorkspace()
    storeDemoSession(demoSession)
    setAuthUser(null)
    setSession(demoSession)
  }, [])

  const signOut = useCallback(async (): Promise<void> => {
    if (!isSupabaseConfigured || session?.mode === 'demo') {
      await demoAuthService.signOut()
      storeDemoSession(null)
      setSession(null)
      setAuthUser(null)
      return
    }
    setIsBusy(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setSession(null)
      setAuthUser(null)
    } finally {
      setIsBusy(false)
    }
  }, [session?.mode])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      isBusy,
      isSupabaseConfigured,
      enterDemo,
      signIn,
      signUp,
      signOut,
    }),
    [session, isBusy, enterDemo, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
