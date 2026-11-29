import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from './components/auth'
import { router } from './routes'

export function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}

export default App
