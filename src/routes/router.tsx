import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '../layouts/AppLayout'
import {
  CustomersPage,
  DashboardPage,
  NotFoundPage,
  SettingsPage,
  TransactionsPage,
  VoiceCounterPage,
} from '../pages'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: 'voice-counter',
        element: <VoiceCounterPage />,
      },
      {
        path: 'customers',
        element: <CustomersPage />,
      },
      {
        path: 'transactions',
        element: <TransactionsPage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
])
