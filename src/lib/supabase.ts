import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

/**
 * True only when both Supabase variables are provided at build time.
 * Without them the app still starts and runs fully in demo mode.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const SUPABASE_NOT_CONFIGURED_MESSAGE =
  'Supabase key not set. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env to enable sign-in, or explore the demo workspace.'

function createUnconfiguredClient(): SupabaseClient {
  // Any access to the client throws a readable error instead of crashing at import time.
  return new Proxy({} as SupabaseClient, {
    get() {
      throw new Error(SUPABASE_NOT_CONFIGURED_MESSAGE)
    },
  })
}

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : createUnconfiguredClient()
