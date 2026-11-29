import { createBrowserRouter } from 'react-router-dom'
import { ProtectedRoute, PublicOnlyRoute } from '../components/auth'
import { AppLayout } from '../layouts/AppLayout'
import {
  CustomersPage,
  DashboardPage,
  LoginPage,
  NotFoundPage,
  SettingsPage,
  SignupPage,
  TransactionsPage,
  VoiceCounterPage,
} from '../pages'

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        path: '/signup',
        element: <SignupPage />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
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
    ],
  },
])
