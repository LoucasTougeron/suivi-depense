import { describe, expect, it } from 'vitest'
import {
  budgetStatus,
  compare,
  compareMonths,
  cumulativeSpending,
  expensesByCategory,
  monthlyHistory,
  summarizeMonth
} from '@shared/calc'
import { addMonths, daysInMonth, isValidISODate, monthDiff, monthRange } from '@shared/dates'
import type { Transaction } from '@shared/types'

let nextId = 1
const tx = (date: string, amount: number, type: 'expense' | 'income' = 'expense', categoryId: number | null = 1): Transaction => ({
  id: nextId++,
  type,
  amount,
  categoryId,
  date,
  note: '',
  recurringId: null,
  createdAt: '',
  accountId: null,
  savingId: null,
  debtId: null
})

describe('dates', () => {
  it('ajoute des mois en passant les années', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-03', -14)).toBe('2025-01')
  })
  it('calcule les écarts et plages de mois', () => {
    expect(monthDiff('2025-11', '2026-02')).toBe(3)
    expect(monthRange('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })
  it('connaît les années bissextiles', () => {
    expect(daysInMonth('2028-02')).toBe(29)
    expect(daysInMonth('2026-02')).toBe(28)
  })
  it('valide les dates réelles uniquement', () => {
    expect(isValidISODate('2026-02-28')).toBe(true)
    expect(isValidISODate('2026-02-30')).toBe(false)
    expect(isValidISODate('2026-13-01')).toBe(false)
    expect(isValidISODate('26-01-01')).toBe(false)
  })
})

describe('totaux mensuels', () => {
  const data = [
    tx('2026-10-03', 5000),
    tx('2026-10-20', 2500),
    tx('2026-10-28', 200000, 'income'),
    tx('2026-11-01', 10000),
    tx('2026-11-15', 1500, 'expense', 2),
    tx('2026-11-28', 210000, 'income'),
    tx('2025-11-10', 99999)
  ]

  it('somme dépenses, revenus et solde du mois uniquement', () => {
    expect(summarizeMonth(data, '2026-11')).toEqual({ expenses: 11500, income: 210000, savings: 0, debts: 0, balance: 198500 })
    expect(summarizeMonth(data, '2026-10')).toEqual({ expenses: 7500, income: 200000, savings: 0, debts: 0, balance: 192500 })
  })

  it('renvoie des zéros pour un mois vide', () => {
    expect(summarizeMonth(data, '2026-05')).toEqual({ expenses: 0, income: 0, savings: 0, debts: 0, balance: 0 })
  })

  it('compare au mois précédent en valeur et en %', () => {
    const c = compareMonths(data, '2026-11')
    expect(c.expenses.delta).toBe(4000)
    expect(c.expenses.percent).toBeCloseTo(53.333, 2)
    expect(c.income.percent).toBeCloseTo(5)
  })

  it('pas de pourcentage si le mois précédent est à zéro', () => {
    expect(compare(100, 0)).toEqual({ delta: 100, percent: null })
  })

  it('pourcentage cohérent avec un solde précédent négatif', () => {
    // -100 → +100 : amélioration de 200 %
    expect(compare(100, -100).percent).toBe(200)
  })

  it('répartit par catégorie, trié par montant', () => {
    const byCat = expensesByCategory(data, '2026-11')
    expect(byCat.map((c) => c.categoryId)).toEqual([1, 2])
    expect(byCat[0].share).toBeCloseTo(10000 / 11500)
  })

  it("construit l'historique sur 12 mois", () => {
    const h = monthlyHistory(data, '2026-11', 12)
    expect(h).toHaveLength(12)
    expect(h[0].month).toBe('2025-12')
    expect(h[11]).toEqual({ month: '2026-11', expenses: 11500, income: 210000, savings: 0, debts: 0, balance: 198500 })
    // 2025-11 est hors fenêtre
    expect(h.reduce((s, p) => s + p.expenses, 0)).toBe(19000)
  })
})

describe('courbe cumulée', () => {
  const data = [tx('2026-11-02', 1000), tx('2026-11-02', 500), tx('2026-11-10', 2000), tx('2026-10-31', 700)]

  it('cumule jour après jour et s’arrête à aujourd’hui', () => {
    const pts = cumulativeSpending(data, '2026-11', '2026-11-12')
    expect(pts).toHaveLength(31) // max(30 jours en novembre, 31 en octobre)
    expect(pts[0].current).toBe(0)
    expect(pts[1].current).toBe(1500)
    expect(pts[9].current).toBe(3500)
    expect(pts[11].current).toBe(3500)
    expect(pts[12].current).toBeNull()
    expect(pts[30].previous).toBe(700)
    expect(pts[30].current).toBeNull()
  })

  it('affiche tout le mois si le mois est passé', () => {
    const pts = cumulativeSpending(data, '2026-11', '2026-12-05')
    expect(pts[29].current).toBe(3500)
  })
})

describe('budgets', () => {
  it('reste vert sous 80 %', () => {
    expect(budgetStatus(7999, 10000).level).toBe('ok')
  })
  it('passe à l’orange à 80 %', () => {
    expect(budgetStatus(8000, 10000).level).toBe('warning')
    expect(budgetStatus(10000, 10000).level).toBe('warning')
  })
  it('passe au rouge au-delà de 100 %', () => {
    const s = budgetStatus(10001, 10000)
    expect(s.level).toBe('over')
    expect(s.remaining).toBe(-1)
  })
  it('gère un budget nul', () => {
    expect(budgetStatus(0, 0).level).toBe('ok')
    expect(budgetStatus(1, 0).level).toBe('over')
  })
})
