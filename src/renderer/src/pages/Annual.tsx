import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { availableYears, overspending, subscriptions, yearSummary } from '@shared/annual'
import { currentMonth } from '@shared/dates'
import { formatPercent } from '@shared/money'
import type { Cents } from '@shared/types'
import { ChartLegend, LegendItem, YearBars } from '@/components/Charts'
import { ChartIllustration } from '@/components/Illustrations'
import { PageHeader } from '@/components/Shell'
import { Button, Card, CardHeader, EmptyState, IconButton, ProgressBar, Stat, cx } from '@/components/ui'
import { formatShortMonth, formatWhole } from '@/lib/format'
import { chartColors } from '@/lib/hooks'
import { CategoryIcon, DEBT_COLOR, SAVING_COLOR, UNCATEGORIZED, accountStyle, describeMovement } from '@/lib/icons'
import { useApp } from '@/lib/store'

export function AnnualPage() {
  const { transactions, categories, categoryById, accountById, savingById, debtById, recurring, savings, debts, money, resolvedTheme, setMonth, setPage } = useApp()
  const c = chartColors(resolvedTheme)
  const thisYear = Number(currentMonth().slice(0, 4))
  const years = useMemo(() => availableYears(transactions, thisYear), [transactions, thisYear])
  const [year, setYear] = useState(thisYear)

  const summary = useMemo(() => yearSummary(transactions, year), [transactions, year])
  const over = useMemo(() => overspending(summary, categories, currentMonth()), [summary, categories])
  const subs = useMemo(() => subscriptions(recurring), [recurring])

  const { totals } = summary
  const showSavings = savings.length > 0 || totals.savings !== 0
  const showDebts = debts.length > 0 || totals.debts !== 0
  const average = (total: Cents): string => (summary.activeMonths ? `${money(Math.round(total / summary.activeMonths))} / mois en moyenne` : 'Aucun mouvement')
  const cards = 3 + Number(showSavings) + Number(showDebts)
  const index = years.indexOf(year)

  const stepper = (
    <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1 shadow-soft">
      <IconButton label="Année précédente" disabled={index === years.length - 1} className="disabled:opacity-30" onClick={() => setYear(years[index + 1])}>
        <ChevronLeft size={16} />
      </IconButton>
      <span className="num min-w-[64px] text-center text-sm font-semibold">{year}</span>
      <IconButton label="Année suivante" disabled={index <= 0} className="disabled:opacity-30" onClick={() => setYear(years[index - 1])}>
        <ChevronRight size={16} />
      </IconButton>
    </div>
  )

  if (summary.activeMonths === 0) {
    return (
      <>
        <PageHeader title="Vue annuelle" subtitle={`Récapitulatif ${year}`} actions={stepper} />
        <Card>
          <EmptyState
            illustration={<ChartIllustration />}
            title={`Rien en ${year}`}
            message="Le récapitulatif de l’année apparaîtra ici dès que vous aurez saisi des transactions."
            action={
              <Button variant="primary" onClick={() => setPage('transactions')}>
                Voir les transactions
              </Button>
            }
          />
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Vue annuelle" subtitle={`Récapitulatif ${year} · ${summary.activeMonths} mois avec des mouvements`} actions={stepper} />

      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cards}, minmax(0, 1fr))` }}>
        <Stat label="Revenus" value={money(totals.income)} hint={average(totals.income)} tone="good" />
        <Stat label="Dépenses" value={money(totals.expenses)} hint={average(totals.expenses)} />
        {showDebts && <Stat label="Crédits remboursés" value={money(totals.debts)} hint={average(totals.debts)} />}
        {showSavings && (
          <Stat
            label="Épargne"
            value={money(totals.savings, { signed: true })}
            hint={summary.savingsRate === null ? 'Aucun revenu' : `${formatPercent(summary.savingsRate * 100, false)} des revenus`}
          />
        )}
        <Stat label="Reste" value={money(totals.balance, { signed: true })} hint={average(totals.balance)} tone={totals.balance < 0 ? 'bad' : undefined} />
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Mois par mois"
          subtitle="Cliquez sur un mois pour ouvrir son tableau de bord"
          right={
            <ChartLegend>
              <LegendItem color={c.income} label="Revenus" />
              <LegendItem color={c.expense} label="Dépenses" />
              {showDebts && <LegendItem color={DEBT_COLOR} label="Crédits" />}
              {showSavings && <LegendItem color={SAVING_COLOR} label="Épargne" />}
            </ChartLegend>
          }
        />
        <div className="px-3 pt-3 pb-4">
          <YearBars
            data={summary.months}
            showSavings={showSavings}
            showDebts={showDebts}
            onSelect={(m) => {
              setMonth(m)
              setPage('dashboard')
            }}
          />
        </div>
      </Card>

      <Card className="mt-4">
        <CardHeader title="Détail de l’année" subtitle="Montants arrondis à l’unité" />
        <div className="overflow-x-auto px-3 pt-3 pb-4">
          <table className="num w-full min-w-[900px] border-separate border-spacing-0 text-xs">
            <thead>
              <tr className="text-faint">
                <th className="sticky left-0 bg-surface px-3 py-2 text-left font-medium" />
                {summary.months.map((m) => (
                  <th key={m.month} className="px-1.5 py-2 text-right font-medium">
                    {formatShortMonth(m.month)}
                  </th>
                ))}
                <th className="px-2 py-2 text-right font-semibold text-muted">Total</th>
                <th className="px-2 py-2 text-right font-medium">Moy.</th>
              </tr>
            </thead>
            <tbody>
              <YearRow label="Revenus" values={summary.months.map((m) => m.income)} activeMonths={summary.activeMonths} strong tone="good" />
              {summary.byCategory.map((row) => {
                const cat = row.categoryId !== null ? categoryById.get(row.categoryId) : undefined
                return (
                  <YearRow
                    key={String(row.categoryId)}
                    label={
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ backgroundColor: cat?.color ?? UNCATEGORIZED.color }} />
                        <span className="truncate">{cat?.name ?? UNCATEGORIZED.name}</span>
                      </span>
                    }
                    values={row.months}
                    activeMonths={summary.activeMonths}
                    limit={cat?.budget ?? null}
                  />
                )
              })}
              <YearRow label="Total dépenses" values={summary.months.map((m) => m.expenses)} activeMonths={summary.activeMonths} strong />
              {showDebts && <YearRow label="Crédits" values={summary.months.map((m) => m.debts)} activeMonths={summary.activeMonths} />}
              {showSavings && <YearRow label="Épargne" values={summary.months.map((m) => m.savings)} activeMonths={summary.activeMonths} />}
              <YearRow label="Reste" values={summary.months.map((m) => m.balance)} activeMonths={summary.activeMonths} strong signed />
            </tbody>
          </table>
        </div>
        {categories.some((cat) => cat.budget !== null) && <p className="px-6 pb-4 text-xs text-muted">En rouge : les mois où la catégorie a dépassé son budget.</p>}
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Card>
          <CardHeader title="Fixe et variable" subtitle="Les dépenses fixes sont celles créées par une récurrence" />
          <div className="space-y-4 px-6 pt-4 pb-6">
            <Share label="Dépenses fixes" amount={summary.fixed} total={totals.expenses} color={c.expense} />
            <Share label="Dépenses variables" amount={summary.variable} total={totals.expenses} color="#f59e0b" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Par moyen de paiement" subtitle="D’où sont parties les dépenses de l’année" />
          <div className="space-y-4 px-6 pt-4 pb-6">
            {summary.byAccount.map((row) => {
              const account = row.accountId !== null ? accountById.get(row.accountId) : undefined
              return (
                <Share
                  key={String(row.accountId)}
                  label={account?.name ?? 'Non précisé'}
                  icon={<CategoryIcon category={account ? accountStyle(account) : { color: UNCATEGORIZED.color, icon: 'wallet' }} size="sm" />}
                  amount={row.total}
                  total={totals.expenses}
                  color={account?.color ?? UNCATEGORIZED.color}
                />
              )
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Abonnements et charges récurrentes"
            subtitle={subs.length ? `${money(subs.reduce((s, x) => s + x.yearly, 0))} par an au rythme actuel` : undefined}
            right={
              <Button size="sm" variant="ghost" onClick={() => setPage('recurring')}>
                Gérer
              </Button>
            }
          />
          <div className="px-3 pt-2 pb-3">
            {subs.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-muted">Aucune charge récurrente active.</p>}
            {subs.map(({ recurring: r, yearly }) => {
              const { style, name } = describeMovement(r, { categoryById, savingById, debtById })
              return (
                <div key={r.id} className="flex items-center gap-3 rounded-xl px-3 py-2">
                  <CategoryIcon category={style} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{r.note}</div>
                    <div className="truncate text-xs text-muted">
                      {name} · {money(r.amount)} / mois
                    </div>
                  </div>
                  <span className="num text-sm font-semibold">{money(yearly)}</span>
                  <span className="text-xs text-faint">/ an</span>
                </div>
              )
            })}
            {subs.length > 0 && <p className="px-3 pt-2 text-xs text-muted">Un abonnement que vous n’utilisez plus ? Mettez-le en pause dans Récurrentes.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title="Pistes d’économies" subtitle="Catégories au-dessus de leur budget cumulé sur l’année" />
          <div className="px-3 pt-2 pb-3">
            {over.length === 0 && (
              <p className="px-3 py-8 text-center text-[13px] text-muted">
                {categories.some((cat) => cat.budget !== null) ? 'Aucun budget dépassé sur l’année. Bravo !' : 'Définissez des budgets par catégorie pour repérer les dépassements.'}
              </p>
            )}
            {over.map((o) => (
              <div key={o.category.id} className="flex items-center gap-3 rounded-xl px-3 py-2">
                <CategoryIcon category={o.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{o.category.name}</div>
                  <div className="num text-xs text-muted">
                    {money(o.spent)} pour {money(o.budget)} prévus · {o.monthsOver} mois au-dessus
                  </div>
                </div>
                <span className="num text-sm font-semibold text-rose-500">{money(o.over, { signed: true })}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}

/** Ligne du tableau annuel : 12 mois, total et moyenne sur les mois actifs. */
function YearRow({
  label,
  values,
  activeMonths,
  strong,
  signed,
  tone,
  limit
}: {
  label: ReactNode
  values: Cents[]
  activeMonths: number
  strong?: boolean
  signed?: boolean
  tone?: 'good'
  /** Budget mensuel : les mois au-dessus sont signalés. */
  limit?: Cents | null
}) {
  const total = values.reduce((s, v) => s + v, 0)
  const cell = (v: Cents): string => (v === 0 ? '–' : formatWhole(v))
  const negative = (v: Cents): boolean => !!signed && v < 0
  return (
    <tr className={cx(strong && 'font-semibold', tone === 'good' && 'text-emerald-600 dark:text-emerald-400')}>
      <td className={cx('sticky left-0 max-w-[150px] border-t border-line bg-surface px-3 py-2 text-left font-sans text-[13px]', !strong && 'font-medium')}>{label}</td>
      {values.map((v, i) => (
        <td
          key={i}
          className={cx(
            'border-t border-line px-1.5 py-2 text-right',
            v === 0 && 'text-faint',
            (negative(v) || (limit != null && v > limit)) && 'text-rose-500'
          )}
        >
          {cell(v)}
        </td>
      ))}
      <td className={cx('border-t border-line px-2 py-2 text-right font-semibold', negative(total) && 'text-rose-500')}>{cell(total)}</td>
      <td className="border-t border-line px-2 py-2 text-right text-muted">{activeMonths ? cell(Math.round(total / activeMonths)) : '–'}</td>
    </tr>
  )
}

/** Montant et part d'un total, avec une barre proportionnelle. */
function Share({ label, icon, amount, total, color }: { label: string; icon?: ReactNode; amount: Cents; total: Cents; color: string }) {
  const { money } = useApp()
  const ratio = total > 0 ? amount / total : 0
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[13px]">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        <span className="num shrink-0 text-muted">
          <span className="font-semibold text-ink">{money(amount)}</span> · {formatPercent(ratio * 100, false)}
        </span>
      </div>
      <ProgressBar ratio={ratio} level="ok" color={color} />
    </div>
  )
}
