import { AlertTriangle, Check, Pencil, Plus, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { budgetStatus, spentByCategory, type BudgetStatus } from '@shared/calc'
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
      <PageHeader title="Budgets" subtitle={`Plafonds mensuels · ${formatMonth(month)}`} actions={<MonthSwitcher />} />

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
