import { addMonths, daysInMonth, monthOf, monthRange } from './dates'
import type { Category, Cents, MonthKey, Transaction } from './types'

export interface MonthSummary {
  expenses: Cents
  income: Cents
  balance: Cents
}

export function summarizeMonth(transactions: Transaction[], month: MonthKey): MonthSummary {
  let expenses = 0
  let income = 0
  for (const t of transactions) {
    if (monthOf(t.date) !== month) continue
    if (t.type === 'expense') expenses += t.amount
    else income += t.amount
  }
  return { expenses, income, balance: income - expenses }
}

export interface Comparison {
  /** Différence absolue (courant - précédent). */
  delta: Cents
  /** Variation relative en %, ou null si la valeur précédente est nulle. */
  percent: number | null
}

export function compare(current: number, previous: number): Comparison {
  const delta = current - previous
  if (previous === 0) return { delta, percent: null }
  return { delta, percent: (delta / Math.abs(previous)) * 100 }
}

export interface MonthComparison {
  current: MonthSummary
  previous: MonthSummary
  expenses: Comparison
  income: Comparison
  balance: Comparison
}

export function compareMonths(transactions: Transaction[], month: MonthKey): MonthComparison {
  const current = summarizeMonth(transactions, month)
  const previous = summarizeMonth(transactions, addMonths(month, -1))
  return {
    current,
    previous,
    expenses: compare(current.expenses, previous.expenses),
    income: compare(current.income, previous.income),
    balance: compare(current.balance, previous.balance)
  }
}

export type BudgetLevel = 'ok' | 'warning' | 'over'

export interface BudgetStatus {
  spent: Cents
  budget: Cents
  remaining: Cents
  /** Ratio dépensé / budget (0.5 = 50 %). */
  ratio: number
  level: BudgetLevel
}

export const BUDGET_WARNING_RATIO = 0.8

/** Orange à partir de 80 %, rouge strictement au-delà de 100 %. */
export function budgetStatus(spent: Cents, budget: Cents): BudgetStatus {
  const ratio = budget > 0 ? spent / budget : spent > 0 ? Infinity : 0
  const level: BudgetLevel = ratio > 1 ? 'over' : ratio >= BUDGET_WARNING_RATIO ? 'warning' : 'ok'
  return { spent, budget, remaining: budget - spent, ratio, level }
}

export interface CategoryTotal {
  categoryId: number | null
  total: Cents
  share: number
}

/** Dépenses du mois par catégorie, triées par montant décroissant. */
export function expensesByCategory(transactions: Transaction[], month: MonthKey): CategoryTotal[] {
  const totals = new Map<number | null, number>()
  let sum = 0
  for (const t of transactions) {
    if (t.type !== 'expense' || monthOf(t.date) !== month) continue
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amount)
    sum += t.amount
  }
  return [...totals.entries()]
    .map(([categoryId, total]) => ({ categoryId, total, share: sum > 0 ? total / sum : 0 }))
    .sort((a, b) => b.total - a.total)
}

export function spentByCategory(transactions: Transaction[], month: MonthKey): Map<number | null, Cents> {
  return new Map(expensesByCategory(transactions, month).map((c) => [c.categoryId, c.total]))
}

export interface MonthPoint extends MonthSummary {
  month: MonthKey
}

/** Évolution sur les `count` derniers mois se terminant par `end`. */
export function monthlyHistory(transactions: Transaction[], end: MonthKey, count = 12): MonthPoint[] {
  const months = monthRange(end, count)
  const index = new Map(months.map((m, i) => [m, i]))
  const points: MonthPoint[] = months.map((month) => ({ month, expenses: 0, income: 0, balance: 0 }))
  for (const t of transactions) {
    const i = index.get(monthOf(t.date))
    if (i === undefined) continue
    if (t.type === 'expense') points[i].expenses += t.amount
    else points[i].income += t.amount
  }
  for (const p of points) p.balance = p.income - p.expenses
  return points
}

export interface CumulativePoint {
  day: number
  current: Cents | null
  previous: Cents | null
}

/**
 * Dépenses cumulées jour par jour pour `month`, avec le mois précédent en référence.
 * Si `today` est dans le mois, la courbe courante s'arrête à ce jour.
 */
export function cumulativeSpending(
  transactions: Transaction[],
  month: MonthKey,
  today?: string
): CumulativePoint[] {
  const prevMonth = addMonths(month, -1)
  const curDays = daysInMonth(month)
  const prevDays = daysInMonth(prevMonth)
  const curDaily = new Array<number>(curDays + 1).fill(0)
  const prevDaily = new Array<number>(prevDays + 1).fill(0)

  for (const t of transactions) {
    if (t.type !== 'expense') continue
    const m = monthOf(t.date)
    const day = Number(t.date.slice(8, 10))
    if (m === month) curDaily[day] += t.amount
    else if (m === prevMonth) prevDaily[day] += t.amount
  }

  const stopAt = today && monthOf(today) === month ? Number(today.slice(8, 10)) : curDays
  const length = Math.max(curDays, prevDays)
  const points: CumulativePoint[] = []
  let cur = 0
  let prev = 0
  for (let day = 1; day <= length; day++) {
    if (day <= curDays) cur += curDaily[day]
    if (day <= prevDays) prev += prevDaily[day]
    points.push({
      day,
      current: day <= Math.min(stopAt, curDays) ? cur : null,
      previous: day <= prevDays ? prev : null
    })
  }
  return points
}

/** Total des budgets définis. */
export function totalBudget(categories: Category[]): Cents {
  return categories.reduce((s, c) => s + (c.budget ?? 0), 0)
}
