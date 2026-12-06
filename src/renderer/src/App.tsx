import { useEffect } from 'react'
import { Sidebar, Toaster } from './components/Shell'
import { TransactionFormModal } from './components/TransactionForm'
import { Spinner } from './components/ui'
import { useApp } from './lib/store'
import { BudgetsPage } from './pages/Budgets'
import { DashboardPage } from './pages/Dashboard'
import { ProjectionPage } from './pages/Projection'
import { RecurringPage } from './pages/Recurring'
import { SettingsPage } from './pages/Settings'
import { TransactionsPage } from './pages/Transactions'

const PAGES = {
  dashboard: DashboardPage,
  transactions: TransactionsPage,
  budgets: BudgetsPage,
  recurring: RecurringPage,
  projection: ProjectionPage,
  settings: SettingsPage
}

export function App() {
  const { page, loaded, openForm, form } = useApp()

  // Ctrl/Cmd+N : ouvre le formulaire d'ajout depuis n'importe où.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        if (!form) openForm({ mode: 'create', type: 'expense' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openForm, form])

  const Page = PAGES[page]

  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* Zone de déplacement de la fenêtre (barre de titre masquée) */}
        <div className="drag h-10 shrink-0" />
        <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable]">
          <div className="mx-auto max-w-[1120px] px-10 pb-16">
            {loaded ? (
              <div key={page} className="animate-page">
                <Page />
              </div>
            ) : (
              <div className="flex h-[60vh] items-center justify-center">
                <Spinner />
              </div>
            )}
          </div>
        </div>
      </main>
      <TransactionFormModal />
      <Toaster />
    </div>
  )
}
