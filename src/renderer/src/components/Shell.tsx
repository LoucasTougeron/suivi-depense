import { ArrowLeftRight, BookOpen, CalendarRange, ChevronLeft, ChevronRight, Landmark, LayoutDashboard, Monitor, Moon, PiggyBank, Plus, Repeat, Settings, Sun, Target, TrendingUp, Wallet, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { addMonths, currentMonth } from '@shared/dates'
import type { ThemePreference } from '@shared/types'
import { formatMonth } from '@/lib/format'
import { useApp, type Page } from '@/lib/store'
import { Button, IconButton, cx } from './ui'

const NAV: { title: string | null; items: { id: Page; label: string; icon: typeof LayoutDashboard }[] }[] = [
  {
    title: 'Suivi',
    items: [
      { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
      { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
      { id: 'recurring', label: 'Récurrentes', icon: Repeat }
    ]
  },
  {
    title: 'Planifier',
    items: [
      { id: 'budgets', label: 'Budget', icon: Target },
      { id: 'annual', label: 'Vue annuelle', icon: CalendarRange }
    ]
  },
  {
    title: 'Patrimoine',
    items: [
      { id: 'savings', label: 'Épargne et objectifs', icon: PiggyBank },
      { id: 'debts', label: 'Crédits', icon: Landmark },
      { id: 'projection', label: 'Projection', icon: TrendingUp }
    ]
  },
  {
    title: null,
    items: [
      { id: 'settings', label: 'Paramètres', icon: Settings },
      { id: 'guide', label: 'Guide', icon: BookOpen }
    ]
  }
]

const isMac = window.api.window.platform === 'darwin'
const shortcut = isMac ? '⌘N' : 'Ctrl+N'

export function Sidebar() {
  const { page, setPage, openForm, settings, updateSettings } = useApp()
  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-sidebar">
      <div className={cx('drag flex h-14 items-end px-5 pb-1', isMac && 'h-16')}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm shadow-indigo-600/30">
            <Wallet size={15} strokeWidth={2.4} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Dépenses</span>
        </div>
      </div>

      <div className="px-3 pt-5">
        <Button variant="primary" className="w-full justify-between" onClick={() => openForm({ mode: 'create', type: 'expense' })}>
          <span className="flex items-center gap-2">
            <Plus size={16} strokeWidth={2.5} /> Ajouter
          </span>
          <kbd className="rounded-md bg-white/15 px-1.5 py-0.5 font-sans text-[11px] font-medium">{shortcut}</kbd>
        </Button>
      </div>

      <nav className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-2">
        {NAV.map((section, i) => (
          <div key={section.title ?? i} className={cx(i > 0 && 'mt-3', section.title === null && 'border-t border-line pt-3')}>
            {section.title && <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-faint uppercase">{section.title}</div>}
            <div className="space-y-0.5">
              {section.items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPage(id)}
                  aria-current={page === id ? 'page' : undefined}
                  className={cx(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-[7px] text-[13.5px] font-medium transition-colors',
                    page === id ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:bg-surface-2/70 hover:text-ink'
                  )}
                >
                  <Icon size={17} className={page === id ? 'text-indigo-500' : ''} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3">
        <ThemeSwitch value={settings.theme} onChange={(theme) => void updateSettings({ theme })} />
      </div>
    </aside>
  )
}

function ThemeSwitch({ value, onChange }: { value: ThemePreference; onChange: (v: ThemePreference) => void }) {
  const options: { v: ThemePreference; icon: ReactNode; label: string }[] = [
    { v: 'light', icon: <Sun size={14} />, label: 'Clair' },
    { v: 'system', icon: <Monitor size={14} />, label: 'Système' },
    { v: 'dark', icon: <Moon size={14} />, label: 'Sombre' }
  ]
  return (
    <div className="flex rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="Thème">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          title={o.label}
          onClick={() => onChange(o.v)}
          className={cx(
            'flex flex-1 items-center justify-center rounded-lg py-1.5 transition-all',
            value === o.v ? 'bg-surface text-ink shadow-soft' : 'text-faint hover:text-ink'
          )}
        >
          {o.icon}
        </button>
      ))}
    </div>
  )
}

/** En-tête de page : zone de déplacement de la fenêtre + titre + actions. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-6 pt-2 pb-7">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  )
}

export function MonthSwitcher() {
  const { month, setMonth } = useApp()
  const isCurrent = month === currentMonth()
  return (
    <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1 shadow-soft">
      <IconButton label="Mois précédent" onClick={() => setMonth(addMonths(month, -1))}>
        <ChevronLeft size={16} />
      </IconButton>
      <span className="num min-w-[132px] text-center text-sm font-semibold">{formatMonth(month)}</span>
      <IconButton label="Mois suivant" onClick={() => setMonth(addMonths(month, 1))}>
        <ChevronRight size={16} />
      </IconButton>
      {!isCurrent && (
        <button
          type="button"
          onClick={() => setMonth(currentMonth())}
          className="ml-1 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400"
        >
          Aujourd’hui
        </button>
      )}
    </div>
  )
}

export function Toaster() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex animate-toast items-center gap-3 rounded-xl bg-zinc-900 py-2.5 pr-2 pl-4 text-sm text-white shadow-pop dark:bg-zinc-100 dark:text-zinc-900"
        >
          {t.tone === 'success' && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 dark:bg-emerald-500" />}
          {t.tone === 'error' && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
          <span>{t.message}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action!.run()
                dismissToast(t.id)
              }}
              className="rounded-lg px-2.5 py-1 font-semibold text-indigo-300 hover:bg-white/10 dark:text-indigo-600 dark:hover:bg-black/5"
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="Fermer" onClick={() => dismissToast(t.id)} className="rounded-md p-1 opacity-50 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
