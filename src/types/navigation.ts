import type { LucideIcon } from 'lucide-react'

export type AppRoutePath =
  | '/'
  | '/voice-counter'
  | '/customers'
  | '/transactions'
  | '/settings'

export interface NavItem {
  id: string
  label: string
  path: AppRoutePath
  icon: LucideIcon
  description: string
  badge?: string
}
