import { AlertTriangle, Check, Pencil, Plus, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { monthPlan, plannedExpenses, type PlanRow } from '@shared/annual'
import { budgetStatus, spentByCategory, summarizeMonth, type BudgetStatus } from '@shared/calc'
import { debtState } from '@shared/debts'
import { centsToInput, parseAmount } from '@shared/money'
import type { Category } from '@shared/types'
import { TargetIllustration } from '@/components/Illustrations'
import { MonthSwitcher, PageHeader } from '@/components/Shell'
import { Button, Card, EmptyState, IconButton, ProgressBar, cx } from '@/components/ui'
import { useCountUp } from '@/lib/hooks'
import { formatMonth } from '@/lib/format'
import { CategoryIcon } from '@/lib/icons'
import { useApp } from '@/lib/store'

export function BudgetsPage() {
  const { categories, transactions, month, money } = useApp()
  const [editing, setEditing] = useState<number | null>(null)

  const spent = useMemo(() => spentByCategory(transactions, month), [transactions, month])
  const withBudget = categories.filter((c) => c.budget !== null)
  const withoutBudget = categories.filter((c) => c.budget === null)

  const total = useMemo(() => {
    const budget = withBudget.reduce((s, c) => s + c.budget!, 0)
    const used = withBudget.reduce((s, c) => s + (spent.get(c.id) ?? 0), 0)
    return budgetStatus(used, budget)
  }, [withBudget, spent])

  const animatedSpent = useCountUp(total.spent)

  return (
    <>
      <PageHeader title="Budget" subtitle={`Prévu, réel et plafonds par catégorie · ${formatMonth(month)}`} actions={<MonthSwitcher />} />

      <PlanCard />

      {withBudget.length > 0 && (
        <Card className="mb-4 px-7 py-6">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-[13px] font-medium text-muted">Total budgété dépensé</div>
              <div className="num mt-1.5 text-[28px] font-semibold tracking-tight">
                {money(animatedSpent)} <span className="text-lg font-medium text-faint">/ {money(total.budget)}</span>
              </div>
            </div>
            <StatusLabel status={total} />
          </div>
          <ProgressBar ratio={total.ratio} level={total.level} className="mt-4 h-2.5" />
        </Card>
      )}

      {withBudget.length === 0 && (
        <Card className="mb-4">
          <EmptyState
            illustration={<TargetIllustration />}
            title="Aucun budget défini"
            message="Fixez un plafond mensuel par catégorie pour suivre vos dépenses. La barre passe à l’orange à 80 % et au rouge au-delà de 100 %."
          />
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4">
        {withBudget.map((c) => (
          <BudgetCard key={c.id} category={c} spent={spent.get(c.id) ?? 0} editing={editing === c.id} onEdit={() => setEditing(c.id)} onDone={() => setEditing(null)} />
        ))}
      </div>

      {withoutBudget.length > 0 && (
        <>
          <h2 className="mt-10 mb-3 text-[13px] font-semibold tracking-wide text-faint uppercase">Sans budget</h2>
          <Card className="divide-y divide-line">
            {withoutBudget.map((c) =>
              editing === c.id ? (
                <div key={c.id} className="px-5 py-3">
                  <BudgetEditor category={c} onDone={() => setEditing(null)} />
                </div>
              ) : (
                <div key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <CategoryIcon category={c} size="sm" />
                  <span className="flex-1 text-sm font-medium">{c.name}</span>
                  <span className="num text-[13px] text-muted">{money(spent.get(c.id) ?? 0)} ce mois-ci</span>
                  <Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={() => setEditing(c.id)}>
                    Définir un budget
                  </Button>
                </div>
              )
            )}
          </Card>
        </>
      )}
    </>
  )
}

/** Prévu contre réel du mois : revenus, dépenses (somme des budgets), épargne, crédits et reste. */
function PlanCard() {
  const { transactions, categories, recurring, savings, debts, settings, updateSettings, month, money, toast } = useApp()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')

  const plan = useMemo(() => {
    const openDebts = debts.filter((d) => debtState(d, transactions).remaining > 0)
    return monthPlan(summarizeMonth(transactions, month), {
      income: settings.plannedIncome,
      budgets: plannedExpenses(categories, recurring),
      savings: savings.reduce((s, x) => s + (x.monthly ?? 0), 0),
      debts: openDebts.reduce((s, d) => s + d.monthlyPayment, 0)
    })
  }, [transactions, categories, recurring, savings, debts, settings.plannedIncome, month])

  const saveIncome = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const cents = value.trim() ? parseAmount(value) : null
    if (value.trim() && (cents === null || cents <= 0)) {
      toast('Saisissez un montant supérieur à 0', { tone: 'error' })
      return
    }
    await updateSettings({ plannedIncome: cents })
    setEditing(false)
  }

  const rows: { label: string; hint: string; row: PlanRow; higherIsGood: boolean | null; show: boolean; strong?: boolean }[] = [
    { label: 'Revenus', hint: 'Revenu mensuel prévu', row: plan.income, higherIsGood: true, show: true },
    { label: 'Dépenses', hint: 'Budgets par catégorie + charges récurrentes hors budget', row: plan.expenses, higherIsGood: false, show: true },
    { label: 'Épargne', hint: 'Versements mensuels prévus', row: plan.savings, higherIsGood: true, show: savings.length > 0 || plan.savings.actual !== 0 },
    { label: 'Crédits', hint: 'Mensualités des crédits en cours', row: plan.debts, higherIsGood: null, show: debts.length > 0 || plan.debts.actual !== 0 },
    { label: 'Reste', hint: 'Revenus − dépenses − épargne − crédits', row: plan.balance, higherIsGood: true, show: true, strong: true }
  ]

  return (
    <Card className="mb-4">
      <div className="flex items-start justify-between gap-4 px-6 pt-5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">Prévu et réel</h2>
          <p className="mt-0.5 text-[13px] text-muted">Ce que vous aviez prévu pour le mois, comparé à ce qui s’est passé.</p>
        </div>
      </div>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-xs text-faint">
            <th className="px-6 py-2 text-left font-medium" />
            <th className="px-4 py-2 text-right font-medium">Prévu</th>
            <th className="px-4 py-2 text-right font-medium">Réel</th>
            <th className="py-2 pr-6 pl-4 text-right font-medium">Écart</th>
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((r) => r.show)
            .map(({ label, hint, row, higherIsGood, strong }) => {
              const gap = row.planned === null ? null : row.actual - row.planned
              const good = gap === null || gap === 0 || higherIsGood === null ? null : gap > 0 === higherIsGood
              return (
                <tr key={label} className={cx('border-t border-line', strong && 'font-semibold')}>
                  <td className="px-6 py-3">
                    <div>{label}</div>
                    <div className="text-xs font-normal text-muted">{hint}</div>
                  </td>
                  <td className="num px-4 py-3 text-right">
                    {label === 'Revenus' && editing ? (
                      <form onSubmit={saveIncome} className="flex items-center justify-end gap-1">
                        <input
                          autoFocus
                          inputMode="decimal"
                          value={value}
                          placeholder="Revenu prévu"
                          aria-label="Revenu mensuel prévu"
                          onChange={(e) => setValue(e.target.value)}
                          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
                          className="num h-8 w-32 rounded-lg border border-line bg-surface px-2.5 text-right text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15"
                        />
                        <IconButton label="Enregistrer" type="submit" className="text-indigo-600 dark:text-indigo-400">
                          <Check size={16} />
                        </IconButton>
                      </form>
                    ) : label === 'Revenus' ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-surface-2"
                        onClick={() => {
                          setValue(row.planned ? centsToInput(row.planned) : '')
                          setEditing(true)
                        }}
                      >
                        {row.planned === null ? <span className="font-sans text-[13px] font-medium text-indigo-600 dark:text-indigo-400">Définir</span> : money(row.planned)}
                        <Pencil size={12} className="text-faint" />
                      </button>
                    ) : row.planned === null ? (
                      <span className="text-faint">—</span>
                    ) : (
                      money(row.planned)
                    )}
                  </td>
                  <td className="num px-4 py-3 text-right">{money(row.actual)}</td>
                  <td
                    className={cx(
                      'num py-3 pr-6 pl-4 text-right',
                      good === true && 'text-emerald-600 dark:text-emerald-400',
                      good === false && 'text-rose-500',
                      good === null && 'text-muted'
                    )}
                  >
                    {gap === null ? '—' : money(gap, { signed: true })}
                  </td>
                </tr>
              )
            })}
        </tbody>
      </table>
      <div className="h-2" />
    </Card>
  )
}

function StatusLabel({ status }: { status: BudgetStatus }) {
  const { money } = useApp()
  if (status.level === 'over')
    return (
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-rose-500">
        <AlertTriangle size={14} /> Dépassé de <span className="num">{money(-status.remaining)}</span>
      </span>
    )
  return (
    <span className={cx('text-[13px] font-medium', status.level === 'warning' ? 'text-amber-600 dark:text-amber-400' : 'text-muted')}>
      {status.level === 'warning' && <AlertTriangle size={14} className="mr-1 inline -translate-y-px" />}
      Reste <span className="num font-semibold">{money(status.remaining)}</span>
    </span>
  )
}

function BudgetCard({ category, spent, editing, onEdit, onDone }: { category: Category; spent: number; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const { money } = useApp()
  const status = budgetStatus(spent, category.budget!)
  return (
    <Card className="px-5 py-5">
      <div className="flex items-center gap-3">
        <CategoryIcon category={category} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{category.name}</div>
          <div className="num text-xs text-muted">
            {Number.isFinite(status.ratio) ? Math.round(status.ratio * 100) : 100} % utilisé
          </div>
        </div>
        {!editing && (
          <IconButton label="Modifier le budget" onClick={onEdit}>
            <Pencil size={14} />
          </IconButton>
        )}
      </div>
      {editing ? (
        <div className="mt-4">
          <BudgetEditor category={category} onDone={onDone} />
        </div>
      ) : (
        <>
          <div className="mt-4 mb-2 flex items-baseline justify-between">
            <span className="num text-lg font-semibold tracking-tight">
              {money(spent)} <span className="text-sm font-normal text-faint">/ {money(category.budget!)}</span>
            </span>
            <StatusLabel status={status} />
          </div>
          <ProgressBar ratio={status.ratio} level={status.level} />
        </>
      )}
    </Card>
  )
}

function BudgetEditor({ category, onDone }: { category: Category; onDone: () => void }) {
  const { reload, toast } = useApp()
  const [value, setValue] = useState(category.budget ? centsToInput(category.budget) : '')
  const [error, setError] = useState<string | null>(null)

  const save = async (budget: number | null): Promise<void> => {
    try {
      await window.api.categories.update(category.id, { name: category.name, color: category.color, icon: category.icon, budget })
      await reload()
      toast(budget === null ? 'Budget retiré' : 'Budget enregistré', { tone: 'success' })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur')
    }
  }

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    const cents = parseAmount(value)
    if (cents === null || cents <= 0) {
      setError('Saisissez un montant supérieur à 0')
      return
    }
    void save(cents)
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      {category.budget === null && <CategoryIcon category={category} size="sm" />}
      {category.budget === null && <span className="mr-2 text-sm font-medium">{category.name}</span>}
      <input
        autoFocus
        inputMode="decimal"
        value={value}
        placeholder="Budget mensuel"
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
        onKeyDown={(e) => e.key === 'Escape' && onDone()}
        className={cx(
          'num h-9 min-w-0 flex-1 rounded-lg border bg-surface px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15',
          error ? 'border-rose-400' : 'border-line'
        )}
      />
      <IconButton label="Enregistrer" type="submit" className="text-indigo-600 dark:text-indigo-400">
        <Check size={16} />
      </IconButton>
      {category.budget !== null && (
        <Button size="sm" variant="ghost" onClick={() => void save(null)}>
          Retirer
        </Button>
      )}
      <IconButton label="Annuler" onClick={onDone}>
        <X size={16} />
      </IconButton>
      {error && <span className="text-xs text-rose-500">{error}</span>}
    </form>
  )
}
