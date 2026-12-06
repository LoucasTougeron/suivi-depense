import { describe, expect, it } from 'vitest'
import { availableYears, monthPlan, overspending, plannedExpenses, subscriptions, yearSummary } from '@shared/annual'
import { flowOf, monthlyHistory, summarizeMonth } from '@shared/calc'
import { debtRatio, debtState, payoff, payoffPlan } from '@shared/debts'
import { goalStatus, savedInMonth, savingBalances, savingsHistory } from '@shared/savings'
import type { Category, Debt, Goal, Recurring, Saving, Transaction } from '@shared/types'

let nextId = 1
const tx = (date: string, amount: number, patch: Partial<Transaction> = {}): Transaction => ({
  id: nextId++,
  type: 'expense',
  amount,
  categoryId: 1,
  date,
  note: '',
  recurringId: null,
  createdAt: '',
  accountId: null,
  savingId: null,
  debtId: null,
  ...patch
})

const saving = (patch: Partial<Saving> = {}): Saving => ({ id: 1, name: 'Livret A', color: '#10b981', initialBalance: 100000, monthly: 20000, sortOrder: 0, ...patch })
const debt = (patch: Partial<Debt> = {}): Debt => ({
  id: 1,
  name: 'Prêt auto',
  color: '#f43f5e',
  amount: 1200000,
  remainingStart: 1200000,
  rate: 6,
  monthlyPayment: 50000,
  sortOrder: 0,
  ...patch
})

describe('flux : épargne et crédits à part', () => {
  const data = [
    tx('2026-11-28', 300000, { type: 'income', categoryId: null }),
    tx('2026-11-02', 80000),
    tx('2026-11-03', 20000, { savingId: 1, categoryId: null }),
    tx('2026-11-20', 5000, { savingId: 1, categoryId: null, type: 'income' }),
    tx('2026-11-10', 50000, { debtId: 1, categoryId: null })
  ]

  it('classe chaque mouvement', () => {
    expect(data.map(flowOf)).toEqual(['income', 'expense', 'saving', 'saving', 'debt'])
  })

  it('ne compte ni l’épargne ni les crédits dans les dépenses, mais les retire du reste', () => {
    expect(summarizeMonth(data, '2026-11')).toEqual({ income: 300000, expenses: 80000, savings: 15000, debts: 50000, balance: 155000 })
    expect(monthlyHistory(data, '2026-11', 2)[1]).toMatchObject({ expenses: 80000, savings: 15000, debts: 50000 })
  })
})

describe('épargne', () => {
  const s = saving()
  const moves = [
    tx('2026-10-02', 20000, { savingId: 1 }),
    tx('2026-11-02', 20000, { savingId: 1 }),
    tx('2026-11-15', 5000, { savingId: 1, type: 'income' }),
    tx('2026-11-16', 99999, { savingId: 2 }),
    tx('2026-11-17', 99999)
  ]

  it('calcule le solde : départ + versements − retraits', () => {
    expect(savingBalances([s], moves).get(1)).toBe(135000)
    expect(savedInMonth(1, moves, '2026-11')).toBe(15000)
  })

  it('reconstitue le solde fin de mois', () => {
    expect(savingsHistory([s], moves, ['2026-09', '2026-10', '2026-11']).map((p) => p.total)).toEqual([100000, 120000, 135000])
  })

  const goal = (patch: Partial<Goal> = {}): Goal => ({ id: 1, name: 'Voyage', target: 300000, deadline: '2027-02', savingId: 1, saved: 0, sortOrder: 0, ...patch })

  it('indique le montant mensuel nécessaire pour tenir l’échéance', () => {
    const balances = new Map([[1, 135000]])
    // Reste 1 650 € sur novembre → février inclus, soit 4 mois.
    expect(goalStatus(goal(), balances, '2026-11')).toMatchObject({ current: 135000, remaining: 165000, monthsLeft: 4, monthlyNeeded: 41250, done: false, late: false })
    expect(goalStatus(goal({ deadline: null }), balances, '2026-11')).toMatchObject({ monthsLeft: null, monthlyNeeded: null })
  })

  it('signale un objectif atteint ou en retard', () => {
    expect(goalStatus(goal({ target: 100000 }), new Map([[1, 135000]]), '2026-11')).toMatchObject({ done: true, ratio: 1, remaining: 0, monthlyNeeded: 0 })
    expect(goalStatus(goal({ deadline: '2026-09' }), new Map([[1, 135000]]), '2026-11')).toMatchObject({ late: true, monthsLeft: 0, monthlyNeeded: 165000 })
  })

  it('utilise le montant saisi quand l’objectif n’est pas lié à une épargne', () => {
    expect(goalStatus(goal({ savingId: null, saved: 60000 }), new Map(), '2026-11').current).toBe(60000)
    // Épargne liée supprimée : on retombe sur le montant saisi.
    expect(goalStatus(goal({ savingId: 99, saved: 1000 }), new Map(), '2026-11').current).toBe(1000)
  })
})

describe('crédits', () => {
  it('répartit chaque remboursement entre intérêts et capital', () => {
    // 12 000 € à 6 % : 60 € d'intérêts le premier mois, 440 € de capital.
    const state = debtState(debt(), [tx('2026-10-05', 50000, { debtId: 1 }), tx('2026-11-05', 50000, { debtId: 1 }), tx('2026-11-06', 50000, { debtId: 2 })])
    expect(state.remaining).toBe(1200000 - 44000 - 44220)
    expect(state.interestPaid).toBe(6000 + 5780)
    expect(state.paid).toBe(100000)
  })

  it('tient compte du capital déjà remboursé avant le suivi', () => {
    const state = debtState(debt({ remainingStart: 600000, rate: 0 }), [tx('2026-11-05', 100000, { debtId: 1 })])
    expect(state).toMatchObject({ remaining: 500000, repaid: 700000, interestPaid: 0 })
    expect(state.ratio).toBeCloseTo(7 / 12)
  })

  it('ne descend pas sous zéro', () => {
    expect(debtState(debt({ remainingStart: 10000, rate: 0 }), [tx('2026-11-05', 50000, { debtId: 1 })]).remaining).toBe(0)
  })

  it('calcule la durée et le coût restants', () => {
    expect(payoff(120000, 0, 10000)).toEqual({ months: 12, interest: 0 })
    const p = payoff(1200000, 6, 50000)!
    expect(p.months).toBe(26)
    expect(p.interest).toBeGreaterThan(80000)
    expect(p.interest).toBeLessThan(85000)
    expect(payoff(0, 6, 50000)).toEqual({ months: 0, interest: 0 })
  })

  it('renvoie null quand la mensualité ne couvre pas les intérêts', () => {
    expect(payoff(1200000, 12, 10000)).toBeNull()
    expect(payoffPlan([{ id: 1, remaining: 1200000, rate: 12, monthly: 10000 }], 0, 'avalanche')).toBeNull()
  })

  const debts = [
    { id: 1, remaining: 300000, rate: 2, monthly: 10000 },
    { id: 2, remaining: 900000, rate: 12, monthly: 20000 }
  ]

  it('boule de neige solde d’abord la plus petite dette, avalanche le taux le plus élevé', () => {
    const snowball = payoffPlan(debts, 20000, 'snowball')!
    const avalanche = payoffPlan(debts, 20000, 'avalanche')!
    expect(snowball.order[0].id).toBe(1)
    expect(avalanche.order[0].id).toBe(2)
    expect(avalanche.interest).toBeLessThan(snowball.interest)
    expect(avalanche.months).toBeLessThanOrEqual(snowball.months)
  })

  it('un surplus mensuel raccourcit le remboursement', () => {
    const base = payoffPlan(debts, 0, 'avalanche')!
    const faster = payoffPlan(debts, 20000, 'avalanche')!
    expect(faster.months).toBeLessThan(base.months)
    expect(faster.interest).toBeLessThan(base.interest)
    expect(payoffPlan([], 0, 'snowball')).toEqual({ months: 0, interest: 0, order: [] })
  })

  it('sans surplus et pour une seule dette, le plan rejoint le calcul simple', () => {
    const single = payoffPlan([{ id: 1, remaining: 1200000, rate: 6, monthly: 50000 }], 0, 'snowball')!
    const simple = payoff(1200000, 6, 50000)!
    expect(single.months).toBe(simple.months)
    expect(single.interest).toBe(simple.interest)
  })

  it('calcule le taux d’endettement', () => {
    expect(debtRatio(70000, 200000)).toBeCloseTo(0.35)
    expect(debtRatio(70000, 0)).toBeNull()
  })
})

describe('vue annuelle', () => {
  const data = [
    tx('2026-01-28', 200000, { type: 'income', categoryId: null }),
    tx('2026-02-28', 200000, { type: 'income', categoryId: null }),
    tx('2026-01-05', 90000, { categoryId: 1, recurringId: 4, accountId: 1 }),
    tx('2026-02-05', 90000, { categoryId: 1, recurringId: 4, accountId: 1 }),
    tx('2026-02-10', 30000, { categoryId: 2, accountId: 2 }),
    tx('2026-02-11', 20000, { savingId: 1, categoryId: null }),
    tx('2026-02-12', 25000, { debtId: 1, categoryId: null }),
    tx('2025-12-31', 77777, { categoryId: 2 }),
    tx('2027-01-01', 88888, { categoryId: 2 })
  ]
  const summary = yearSummary(data, 2026)

  it('totalise l’année sans déborder sur les années voisines', () => {
    expect(summary.totals).toEqual({ income: 400000, expenses: 210000, savings: 20000, debts: 25000, balance: 145000 })
    expect(summary.months).toHaveLength(12)
    expect(summary.months[1]).toMatchObject({ month: '2026-02', expenses: 120000 })
    expect(summary.activeMonths).toBe(2)
    expect(summary.savingsRate).toBeCloseTo(0.05)
  })

  it('ventile par catégorie, par compte, et entre fixe et variable', () => {
    expect(summary.byCategory.map((c) => [c.categoryId, c.total])).toEqual([
      [1, 180000],
      [2, 30000]
    ])
    expect(summary.byCategory[0].months.slice(0, 3)).toEqual([90000, 90000, 0])
    expect(summary.byAccount.map((a) => [a.accountId, a.total])).toEqual([
      [1, 180000],
      [2, 30000]
    ])
    expect(summary.fixed).toBe(180000)
    expect(summary.variable).toBe(30000)
  })

  it('liste les années disponibles', () => {
    expect(availableYears(data, 2026)).toEqual([2027, 2026, 2025])
    expect(availableYears([], 2026)).toEqual([2026])
  })

  const category = (id: number, budget: number | null): Category => ({ id, name: `C${id}`, color: '#000000', icon: 'tag', budget, sortOrder: id })

  it('repère les budgets dépassés sur les mois écoulés seulement', () => {
    const cats = [category(1, 80000), category(2, 40000), category(3, null)]
    // En février : budget cumulé 1 600 € pour 1 800 € dépensés ; la catégorie 2 reste sous son budget.
    expect(overspending(summary, cats, '2026-02')).toEqual([{ category: cats[0], spent: 180000, budget: 160000, over: 20000, monthsOver: 2 }])
    // En fin d'année, 12 mois de budget couvrent largement les dépenses.
    expect(overspending(summary, cats, '2027-03')).toEqual([])
    expect(overspending(summary, cats, '2025-06')).toEqual([])
  })

  it('classe les abonnements par coût annuel, hors épargne, crédits, revenus et pauses', () => {
    const rec = (id: number, amount: number, patch: Partial<Recurring> = {}): Recurring => ({
      id,
      type: 'expense',
      amount,
      categoryId: 1,
      note: `R${id}`,
      dayOfMonth: 1,
      startMonth: '2026-01',
      lastGenerated: null,
      active: true,
      accountId: null,
      savingId: null,
      debtId: null,
      ...patch
    })
    const list = [rec(1, 1099), rec(2, 2999), rec(3, 5000, { active: false }), rec(4, 20000, { savingId: 1 }), rec(5, 25000, { debtId: 1 }), rec(6, 99999, { type: 'income' })]
    expect(subscriptions(list).map((s) => [s.recurring.id, s.yearly])).toEqual([
      [2, 35988],
      [1, 13188]
    ])
    // Prévu : budget de la catégorie 2, plus les récurrences actives de la catégorie 1 (sans budget) ;
    // une récurrence dans une catégorie budgétée est déjà couverte par son budget.
    const cats = [category(1, null), category(2, 40000)]
    expect(plannedExpenses(cats, [...list, rec(7, 3000, { categoryId: 2 }), rec(8, 500, { categoryId: null })])).toBe(40000 + 1099 + 2999 + 500)
  })

  it('compare le prévu et le réel', () => {
    const actual = summarizeMonth(data, '2026-02')
    const plan = monthPlan(actual, { income: 210000, budgets: 100000, savings: 20000, debts: 25000 })
    expect(plan.income).toEqual({ planned: 210000, actual: 200000 })
    expect(plan.expenses).toEqual({ planned: 100000, actual: 120000 })
    expect(plan.balance).toEqual({ planned: 65000, actual: 35000 })
    expect(monthPlan(actual, { income: null, budgets: 0, savings: 0, debts: 0 })).toMatchObject({
      income: { planned: null },
      expenses: { planned: null },
      balance: { planned: null }
    })
  })
})
