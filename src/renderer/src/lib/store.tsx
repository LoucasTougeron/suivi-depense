import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { currentMonth } from '@shared/dates'
import { formatMoney } from '@shared/money'
import type { Account, Category, Cents, Debt, Goal, MonthKey, Recurring, Saving, Settings, Transaction, TransactionType } from '@shared/types'

export type Page = 'dashboard' | 'transactions' | 'recurring' | 'budgets' | 'annual' | 'savings' | 'debts' | 'projection' | 'settings' | 'guide'

export interface Toast {
  id: number
  message: string
  tone: 'default' | 'success' | 'error'
  action?: { label: string; run: () => void }
}

/** À la création, `savingId` ou `debtId` préremplit un mouvement d'épargne ou un remboursement. */
export type FormState =
  | { mode: 'create'; type: TransactionType; savingId?: number; debtId?: number }
  | { mode: 'edit'; transaction: Transaction }
  | null

interface AppState {
  loaded: boolean
  categories: Category[]
  categoryById: Map<number, Category>
  transactions: Transaction[]
  recurring: Recurring[]
  accounts: Account[]
  accountById: Map<number, Account>
  savings: Saving[]
  savingById: Map<number, Saving>
  goals: Goal[]
  debts: Debt[]
  debtById: Map<number, Debt>
  settings: Settings
  resolvedTheme: 'light' | 'dark'
  month: MonthKey
  setMonth: (m: MonthKey) => void
  page: Page
  setPage: (p: Page) => void
  reload: () => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  money: (cents: Cents, opts?: { signed?: boolean; compact?: boolean }) => string
  toasts: Toast[]
  toast: (message: string, opts?: Partial<Omit<Toast, 'id' | 'message'>>) => void
  dismissToast: (id: number) => void
  form: FormState
  openForm: (state: Exclude<FormState, null>) => void
  closeForm: () => void
  /** Supprime une transaction avec possibilité d'annuler via le toast. */
  deleteTransaction: (tx: Transaction) => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

export function useApp(): AppState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>')
  return ctx
}

function useSystemDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent): void => setDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return dark
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [recurring, setRecurring] = useState<Recurring[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [savings, setSavings] = useState<Saving[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [debts, setDebts] = useState<Debt[]>([])
  const [settings, setSettings] = useState<Settings>({ currency: 'EUR', theme: 'system', plannedIncome: null })
  const [month, setMonth] = useState<MonthKey>(currentMonth())
  const [page, setPage] = useState<Page>('dashboard')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [form, setForm] = useState<FormState>(null)
  const toastId = useRef(0)
  const systemDark = useSystemDark()

  const reload = useCallback(async () => {
    const [c, t, r, s, a, sv, g, d] = await Promise.all([
      window.api.categories.list(),
      window.api.transactions.list(),
      window.api.recurring.list(),
      window.api.settings.get(),
      window.api.accounts.list(),
      window.api.savings.list(),
      window.api.goals.list(),
      window.api.debts.list()
    ])
    setCategories(c)
    setTransactions(t)
    setRecurring(r)
    setSettings(s)
    setAccounts(a)
    setSavings(sv)
    setGoals(g)
    setDebts(d)
    setLoaded(true)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  // Au retour sur l'appli (ex. le lendemain, nouveau mois), on génère les récurrences manquantes.
  useEffect(() => {
    const onFocus = async (): Promise<void> => {
      if ((await window.api.recurring.run()) > 0) await reload()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [reload])

  const resolvedTheme: 'light' | 'dark' = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
    window.api.window.setTitleBarColors(
      resolvedTheme === 'dark' ? { background: '#14161b', symbol: '#e4e4e7' } : { background: '#fbfbfc', symbol: '#3f3f46' }
    )
  }, [resolvedTheme])

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }))
    setSettings(await window.api.settings.set(patch))
  }, [])

  const dismissToast = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), [])

  const toast = useCallback<AppState['toast']>(
    (message, opts = {}) => {
      const id = ++toastId.current
      setToasts((ts) => [...ts.slice(-2), { id, message, tone: opts.tone ?? 'default', action: opts.action }])
      window.setTimeout(() => dismissToast(id), opts.action ? 6000 : 3500)
    },
    [dismissToast]
  )

  const deleteTransaction = useCallback(
    async (tx: Transaction) => {
      const removed = await window.api.transactions.remove(tx.id)
      setTransactions((ts) => ts.filter((t) => t.id !== tx.id))
      const label = tx.savingId !== null ? 'Mouvement d’épargne supprimé' : tx.debtId !== null ? 'Remboursement supprimé' : tx.type === 'expense' ? 'Dépense supprimée' : 'Revenu supprimé'
      toast(label, {
        action: {
          label: 'Annuler',
          run: async () => {
            await window.api.transactions.restore(removed)
            await reload()
          }
        }
      })
    },
    [toast, reload]
  )

  const value = useMemo<AppState>(
    () => ({
      loaded,
      categories,
      categoryById: new Map(categories.map((c) => [c.id, c])),
      transactions,
      recurring,
      accounts,
      accountById: new Map(accounts.map((a) => [a.id, a])),
      savings,
      savingById: new Map(savings.map((s) => [s.id, s])),
      goals,
      debts,
      debtById: new Map(debts.map((d) => [d.id, d])),
      settings,
      resolvedTheme,
      month,
      setMonth,
      page,
      setPage,
      reload,
      updateSettings,
      money: (cents, opts) => formatMoney(cents, settings.currency, opts),
      toasts,
      toast,
      dismissToast,
      form,
      openForm: setForm,
      closeForm: () => setForm(null),
      deleteTransaction
    }),
    [loaded, categories, transactions, recurring, accounts, savings, goals, debts, settings, resolvedTheme, month, page, reload, updateSettings, toasts, toast, dismissToast, form, deleteTransaction]
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
