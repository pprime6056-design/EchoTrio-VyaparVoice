import {
  ArrowLeftRight,
  LayoutDashboard,
  Mic,
  Settings,
  Users,
} from 'lucide-react'
import type { NavItem } from '../types'

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    description: 'Daily business overview and cash flow summary',
  },
  {
    id: 'voice-counter',
    label: 'Voice Counter',
    path: '/voice-counter',
    icon: Mic,
    description: 'Record bills and ledger entries hands-free by voice',
    badge: 'Voice',
  },
  {
    id: 'customers',
    label: 'Customers',
    path: '/customers',
    icon: Users,
    description: 'Manage party balances, udhar, and customer profiles',
  },
  {
    id: 'transactions',
    label: 'Transactions',
    path: '/transactions',
    icon: ArrowLeftRight,
    description: 'Browse sales, purchases, and payment daybook entries',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    icon: Settings,
    description: 'Configure shop profile, voice language, and preferences',
  },
] as const
