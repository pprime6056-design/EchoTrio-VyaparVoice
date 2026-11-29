import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar, Topbar } from '../components/layout'
import { PRIMARY_NAV_ITEMS } from '../data/navigation'
import { useDocumentTitle } from '../hooks'

export function AppLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { pathname } = useLocation()

  const activeNavItem = PRIMARY_NAV_ITEMS.find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  )
  const sectionTitle = activeNavItem?.label ?? 'Page Not Found'

  useDocumentTitle(sectionTitle)

  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary">
      <Sidebar
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <Topbar
          sectionTitle={sectionTitle}
          onOpenMenu={() => setIsMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
