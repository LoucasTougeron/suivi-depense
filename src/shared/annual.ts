import { flowOf, monthlyHistory, type MonthPoint, type MonthSummary } from './calc'
import type { Category, Cents, MonthKey, Recurring, Transaction } from './types'

export interface CategoryYear {
  categoryId: number | null
  /** Dépenses de janvier à décembre. */
  months: Cents[]
  total: Cents
}

export interface AccountTotal {
  accountId: number | null
  total: Cents
  share: number
}

export interface YearSummary {
  year: number
  months: MonthPoint[]
  totals: MonthSummary
  /** Nombre de mois avec au moins un mouvement (sert aux moyennes). */
  activeMonths: number
  /** Part des revenus mise de côté, ou null sans revenu. */
  savingsRate: number | null
  byCategory: CategoryYear[]
  byAccount: AccountTotal[]
  /** Dépenses issues d'une récurrence (charges fixes) et les autres (variables). */
  fixed: Cents
  variable: Cents
}

export function yearSummary(transactions: Transaction[], year: number): YearSummary {
  const months = monthlyHistory(transactions, `${year}-12`, 12)
  const totals: MonthSummary = { expenses: 0, income: 0, savings: 0, debts: 0, balance: 0 }
  let activeMonths = 0
  for (const m of months) {
    totals.expenses += m.expenses
    totals.income += m.income
    totals.savings += m.savings
    totals.debts += m.debts
    totals.balance += m.balance
    if (m.expenses || m.income || m.savings || m.debts) activeMonths++
  }

  const categories = new Map<number | null, CategoryYear>()
  const accounts = new Map<number | null, Cents>()
  let fixed = 0
  const prefix = `${year}-`
  for (const t of transactions) {
    if (!t.date.startsWith(prefix) || flowOf(t) !== 'expense') continue
    let row = categories.get(t.categoryId)
    if (!row) categories.set(t.categoryId, (row = { categoryId: t.categoryId, months: new Array<number>(12).fill(0), total: 0 }))
    row.months[Number(t.date.slice(5, 7)) - 1] += t.amount
    row.total += t.amount
    const account = t.accountId ?? null
    accounts.set(account, (accounts.get(account) ?? 0) + t.amount)
    if (t.recurringId !== null) fixed += t.amount
  }

  return {
    year,
    months,
    totals,
    activeMonths,
    savingsRate: totals.income > 0 ? totals.savings / totals.income : null,
    byCategory: [...categories.values()].sort((a, b) => b.total - a.total),
    byAccount: [...accounts.entries()]
      .map(([accountId, total]) => ({ accountId, total, share: totals.expenses > 0 ? total / totals.expenses : 0 }))
      .sort((a, b) => b.total - a.total),
    fixed,
    variable: totals.expenses - fixed
  }
}

/** Années pour lesquelles il existe des mouvements, plus l'année en cours, de la plus récente à la plus ancienne. */
export function availableYears(transactions: Transaction[], currentYear: number): number[] {
  const years = new Set<number>([currentYear])
  for (const t of transactions) years.add(Number(t.date.slice(0, 4)))
  return [...years].sort((a, b) => b - a)
}

export interface Subscription {
  recurring: Recurring
  yearly: Cents
}

/** Charges récurrentes actives (hors épargne et crédits), de la plus coûteuse à la moins coûteuse sur un an. */
export function subscriptions(recurring: Recurring[]): Subscription[] {
  return recurring
    .filter((r) => r.active && flowOf(r) === 'expense')
    .map((r) => ({ recurring: r, yearly: r.amount * 12 }))
    .sort((a, b) => b.yearly - a.yearly)
}

export interface Overspend {
  category: Category
  spent: Cents
  budget: Cents
  over: Cents
  /** Nombre de mois où le budget a été dépassé. */
  monthsOver: number
}

/**
 * Catégories dont les dépenses de l'année dépassent le budget cumulé sur les mois écoulés
 * (`upTo` inclus, pour ne pas compter les mois à venir de l'année en cours).
 */
export function overspending(summary: YearSummary, categories: Category[], upTo: MonthKey): Overspend[] {
  const elapsed = `${summary.year}-12` <= upTo ? 12 : upTo.startsWith(`${summary.year}-`) ? Number(upTo.slice(5, 7)) : 0
  const rows = new Map(summary.byCategory.map((c) => [c.categoryId, c]))
  const result: Overspend[] = []
  for (const category of categories) {
    const row = rows.get(category.id)
    if (category.budget === null || !row || elapsed === 0) continue
    const months = row.months.slice(0, elapsed)
    const spent = months.reduce((s, v) => s + v, 0)
    const budget = category.budget * elapsed
    if (spent > budget) result.push({ category, spent, budget, over: spent - budget, monthsOver: months.filter((v) => v > category.budget!).length })
  }
  return result.sort((a, b) => b.over - a.over)
}

/**
 * Dépenses prévues sur un mois : le budget des catégories qui en ont un, et pour les autres
 * (ou sans catégorie) les charges récurrentes actives, comme un loyer sans plafond défini.
 */
export function plannedExpenses(categories: Category[], recurring: Recurring[]): Cents {
  const budgeted = new Set(categories.filter((c) => c.budget !== null).map((c) => c.id))
  const budgets = categories.reduce((s, c) => s + (c.budget ?? 0), 0)
  const fixed = recurring
    .filter((r) => r.active && flowOf(r) === 'expense' && (r.categoryId === null || !budgeted.has(r.categoryId)))
    .reduce((s, r) => s + r.amount, 0)
  return budgets + fixed
}

export interface PlanRow {
  planned: Cents | null
  actual: Cents
}

export interface MonthPlan {
  income: PlanRow
  expenses: PlanRow
  savings: PlanRow
  debts: PlanRow
  /** Reste prévu et réel une fois tout payé et épargné. */
  balance: PlanRow
}

/** Prévu contre réel pour un mois : revenus prévus, dépenses prévues, versements d'épargne prévus et mensualités. */
export function monthPlan(
  actual: MonthSummary,
  plan: { income: Cents | null; budgets: Cents; savings: Cents; debts: Cents }
): MonthPlan {
  const some = (v: Cents): Cents | null => (v > 0 ? v : null)
  const planned = plan.income === null ? null : plan.income - plan.budgets - plan.savings - plan.debts
  return {
    income: { planned: plan.income, actual: actual.income },
    expenses: { planned: some(plan.budgets), actual: actual.expenses },
    savings: { planned: some(plan.savings), actual: actual.savings },
    debts: { planned: some(plan.debts), actual: actual.debts },
    balance: { planned, actual: actual.balance }
  }
}
