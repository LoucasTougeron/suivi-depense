import { ArrowDownRight, ArrowUpRight, Minus, Plus, Sparkles } from 'lucide-react'
import { useMemo } from 'react'
import { budgetStatus, compareMonths, cumulativeSpending, expensesByCategory, monthlyHistory, spentByCategory, type Comparison } from '@shared/calc'
import { addMonths, monthOf, todayISO } from '@shared/dates'
import { formatPercent } from '@shared/money'
import type { Cents } from '@shared/types'
import { CategoryDonut, ChartLegend, CumulativeChart, LegendItem, MonthlyBars } from '@/components/Charts'
import { ChartIllustration, WalletIllustration } from '@/components/Illustrations'
import { MonthSwitcher, PageHeader } from '@/components/Shell'
import { TransactionRow } from '@/components/TransactionRow'
import { Button, Card, CardHeader, EmptyState, ProgressBar, cx } from '@/components/ui'
import { chartColors, useCountUp } from '@/lib/hooks'
import { formatMonth, formatShortMonth } from '@/lib/format'
import { CategoryIcon } from '@/lib/icons'
import { useApp } from '@/lib/store'

export function DashboardPage() {
  const { transactions, categories, month, setMonth, openForm, setPage, money, resolvedTheme, reload, toast } = useApp()
  const c = chartColors(resolvedTheme)
  const prevMonth = addMonths(month, -1)

  const stats = useMemo(() => {
    const comparison = compareMonths(transactions, month)
    const byCategory = expensesByCategory(transactions, month)
    const history = monthlyHistory(transactions, month, 12)
    const cumulative = cumulativeSpending(transactions, month, todayISO())
    const spent = spentByCategory(transactions, month)
    const budgets = categories
      .filter((cat) => cat.budget !== null)
      .map((cat) => ({ category: cat, status: budgetStatus(spent.get(cat.id) ?? 0, cat.budget!) }))
      .sort((a, b) => b.status.ratio - a.status.ratio)
    const recent = transactions.filter((t) => monthOf(t.date) === month).slice(0, 6)
    return { comparison, byCategory, history, cumulative, budgets, recent }
  }, [transactions, categories, month])

  if (transactions.length === 0) {
    return (
      <>
        <PageHeader title="Tableau de bord" subtitle="Bienvenue ! Commencez par ajouter votre première dépense." />
        <Card>
          <EmptyState
            illustration={<WalletIllustration />}
            title="Aucune transaction pour l’instant"
            message="Ajoutez une dépense ou un revenu pour voir apparaître vos totaux et graphiques. Vous pouvez aussi explorer l’appli avec des données d’exemple."
            action={
              <div className="flex gap-2">
                <Button
                  icon={<Sparkles size={15} />}
                  onClick={async () => {
                    await window.api.data.loadDemo()
                    await reload()
                    toast('Données d’exemple chargées', { tone: 'success' })
                  }}
                >
                  Données d’exemple
                </Button>
                <Button variant="primary" icon={<Plus size={16} />} onClick={() => openForm({ mode: 'create', type: 'expense' })}>
                  Ajouter une dépense
                </Button>
              </div>
            }
          />
        </Card>
      </>
    )
  }

  const { comparison } = stats

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={formatMonth(month)} actions={<MonthSwitcher />} />

      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Dépenses" value={comparison.current.expenses} cmp={comparison.expenses} higherIsGood={false} prevLabel={formatShortMonth(prevMonth)} />
        <StatCard label="Revenus" value={comparison.current.income} cmp={comparison.income} higherIsGood prevLabel={formatShortMonth(prevMonth)} />
        <StatCard label="Solde" value={comparison.current.balance} cmp={comparison.balance} higherIsGood signed prevLabel={formatShortMonth(prevMonth)} highlight />
      </div>

      <div className="mt-4 grid grid-cols-12 gap-4">
        <Card className="col-span-7">
          <CardHeader title="Répartition des dépenses" subtitle="Par catégorie" />
          {stats.byCategory.length ? (
            <CategoryDonut data={stats.byCategory} total={comparison.current.expenses} />
          ) : (
            <EmptyState illustration={<ChartIllustration />} title="Aucune dépense ce mois-ci" message="Les dépenses du mois apparaîtront ici, réparties par catégorie." />
          )}
        </Card>

        <Card className="col-span-5">
          <CardHeader
            title="Dépenses cumulées"
            subtitle="Au fil du mois"
            right={
              <ChartLegend>
                <LegendItem color={c.expense} label={formatShortMonth(month)} />
                <LegendItem color={c.previous} label={formatShortMonth(prevMonth)} dashed />
              </ChartLegend>
            }
          />
          <div className="px-3 pt-3 pb-4">
            <CumulativeChart data={stats.cumulative} monthLabel={formatMonth(month)} prevLabel={formatMonth(prevMonth)} />
          </div>
        </Card>

        <Card className="col-span-12">
          <CardHeader
            title="Évolution sur 12 mois"
            subtitle="Cliquez sur un mois pour l’afficher"
            right={
              <ChartLegend>
                <LegendItem color={c.expense} label="Dépenses" />
                <LegendItem color={c.income} label="Revenus" />
              </ChartLegend>
            }
          />
          <div className="px-3 pt-3 pb-4">
            <MonthlyBars data={stats.history} selected={month} onSelect={setMonth} />
          </div>
        </Card>

        <Card className="col-span-5">
          <CardHeader
            title="Budgets"
            subtitle={stats.budgets.length ? `${stats.budgets.filter((b) => b.status.level === 'over').length} dépassé(s)` : undefined}
            right={
              <Button size="sm" variant="ghost" onClick={() => setPage('budgets')}>
                Tout voir
              </Button>
            }
          />
          <div className="space-y-4 px-6 pt-4 pb-6">
            {stats.budgets.length === 0 && (
              <p className="py-6 text-center text-[13px] text-muted">
                Aucun budget défini.{' '}
                <button type="button" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400" onClick={() => setPage('budgets')}>
                  En créer un
                </button>
              </p>
            )}
            {stats.budgets.slice(0, 5).map(({ category, status }) => (
              <div key={category.id}>
                <div className="mb-1.5 flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2 font-medium">
                    <CategoryIcon category={category} size="sm" />
                    {category.name}
                  </span>
                  <span className="num text-muted">
                    <span className={cx('font-semibold', status.level === 'over' ? 'text-rose-500' : 'text-ink')}>{money(status.spent)}</span> / {money(status.budget)}
                  </span>
                </div>
                <ProgressBar ratio={status.ratio} level={status.level} />
              </div>
            ))}
          </div>
        </Card>

        <Card className="col-span-7">
          <CardHeader
            title="Dernières transactions"
            right={
              <Button size="sm" variant="ghost" onClick={() => setPage('transactions')}>
                Tout voir
              </Button>
            }
          />
          <div className="px-3 pt-2 pb-3">
            {stats.recent.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-muted">Aucune transaction en {formatMonth(month).toLowerCase()}.</p>
            ) : (
              stats.recent.map((t) => <TransactionRow key={t.id} tx={t} />)
            )}
          </div>
        </Card>
      </div>
    </>
  )
}

function StatCard({
  label,
  value,
  cmp,
  higherIsGood,
  signed,
  highlight,
  prevLabel
}: {
  label: string
  value: Cents
  cmp: Comparison
  higherIsGood: boolean
  signed?: boolean
  highlight?: boolean
  prevLabel: string
}) {
  const { money } = useApp()
  const animated = useCountUp(value)
  const up = cmp.delta > 0
  const flat = cmp.delta === 0
  const good = flat ? null : up === higherIsGood
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight

  return (
    <Card className={cx('px-6 py-5', highlight && 'bg-gradient-to-br from-indigo-500/[0.07] to-transparent')}>
      <div className="text-[13px] font-medium text-muted">{label}</div>
      <div className={cx('num mt-2 text-[28px] font-semibold tracking-tight', signed && value < 0 && 'text-rose-500')}>
        {money(animated, { signed })}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        <span
          className={cx(
            'num inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold',
            good === null && 'bg-surface-2 text-muted',
            good === true && 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
            good === false && 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
          )}
        >
          <Icon size={13} strokeWidth={2.5} />
          {cmp.percent === null ? '—' : formatPercent(cmp.percent)}
        </span>
        <span className="num text-muted">
          {money(cmp.delta, { signed: true })} vs {prevLabel}
        </span>
      </div>
    </Card>
  )
}
