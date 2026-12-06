import type { Cents, Debt, Transaction } from './types'

/** Au-delà de 100 ans, on considère qu'une dette ne se rembourse pas. */
const MAX_MONTHS = 1200

/** Seuil d'endettement recommandé par le HCSF pour les crédits immobiliers. */
export const DEBT_RATIO_LIMIT = 0.35

/** Intérêts d'un mois sur un capital, au taux proportionnel (taux annuel / 12), comme les prêts français. */
export function monthlyInterest(remaining: number, annualRate: number): number {
  return (remaining * annualRate) / 1200
}

export interface DebtState {
  /** Capital restant dû. */
  remaining: Cents
  /** Capital remboursé depuis l'origine du prêt. */
  repaid: Cents
  /** Intérêts payés depuis le début du suivi. */
  interestPaid: Cents
  /** Total versé depuis le début du suivi. */
  paid: Cents
  /** Part du capital d'origine déjà remboursée (0 à 1). */
  ratio: number
}

/**
 * État d'un crédit après les remboursements saisis. Chaque remboursement paie d'abord
 * les intérêts du mois sur le capital restant, le reste amortit le capital.
 */
export function debtState(debt: Debt, transactions: Transaction[]): DebtState {
  const payments = transactions.filter((t) => t.debtId === debt.id).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  let remaining = debt.remainingStart
  let interestPaid = 0
  let paid = 0
  for (const p of payments) {
    const interest = Math.min(p.amount, Math.round(monthlyInterest(remaining, debt.rate)))
    remaining = Math.max(0, remaining - (p.amount - interest))
    interestPaid += interest
    paid += p.amount
  }
  const repaid = Math.max(0, debt.amount - remaining)
  return { remaining, repaid, interestPaid, paid, ratio: debt.amount > 0 ? Math.min(1, repaid / debt.amount) : 1 }
}

export interface Payoff {
  /** Nombre de mensualités restantes. */
  months: number
  /** Intérêts restant à payer. */
  interest: Cents
}

/** Durée et coût restants à mensualité constante ; null si la mensualité ne couvre pas les intérêts. */
export function payoff(remaining: Cents, annualRate: number, monthly: Cents): Payoff | null {
  if (remaining <= 0) return { months: 0, interest: 0 }
  let left = remaining
  let interest = 0
  for (let m = 1; m <= MAX_MONTHS; m++) {
    const i = monthlyInterest(left, annualRate)
    if (monthly <= i) return null
    interest += i
    left = left + i - monthly
    if (left <= 0.5) return { months: m, interest: Math.round(interest) }
  }
  return null
}

export type Strategy = 'snowball' | 'avalanche'

export interface PlanDebt {
  id: number
  remaining: Cents
  rate: number
  monthly: Cents
}

export interface PayoffPlan {
  /** Mois nécessaires pour tout solder. */
  months: number
  interest: Cents
  /** Ordre dans lequel les dettes sont soldées, avec le numéro du mois (1 = le mois prochain). */
  order: { id: number; month: number }[]
}

/**
 * Simule le remboursement de plusieurs dettes avec un budget mensuel constant
 * (somme des mensualités + `extra`). Les mensualités sont payées partout, puis tout le surplus
 * — y compris les mensualités libérées par les dettes soldées — va sur la dette prioritaire :
 * le plus petit solde (boule de neige) ou le taux le plus élevé (avalanche).
 * Renvoie null si le budget ne permet pas de solder les dettes.
 */
export function payoffPlan(debts: PlanDebt[], extra: Cents, strategy: Strategy): PayoffPlan | null {
  const open = debts.filter((d) => d.remaining > 0).map((d) => ({ ...d, left: d.remaining as number }))
  if (open.length === 0) return { months: 0, interest: 0, order: [] }
  const budget = open.reduce((s, d) => s + d.monthly, 0) + Math.max(0, extra)
  const priority = (a: (typeof open)[number], b: (typeof open)[number]): number =>
    strategy === 'snowball' ? a.left - b.left || b.rate - a.rate : b.rate - a.rate || a.left - b.left

  let interest = 0
  const order: PayoffPlan['order'] = []
  for (let month = 1; month <= MAX_MONTHS; month++) {
    const active = open.filter((d) => d.left > 0)
    for (const d of active) {
      const i = monthlyInterest(d.left, d.rate)
      interest += i
      d.left += i
    }
    let available = budget
    for (const d of active) {
      const pay = Math.min(d.monthly, d.left, available)
      d.left -= pay
      available -= pay
    }
    for (const d of [...active].sort(priority)) {
      if (available <= 0) break
      const pay = Math.min(d.left, available)
      d.left -= pay
      available -= pay
    }
    let after = 0
    for (const d of active) {
      if (d.left <= 0.5) {
        d.left = 0
        order.push({ id: d.id, month })
      }
      after += d.left
    }
    if (after === 0) return { months: month, interest: Math.round(interest), order }
  }
  return null
}

/** Taux d'endettement : mensualités des crédits en cours / revenus mensuels. Null sans revenu connu. */
export function debtRatio(monthlyPayments: Cents, monthlyIncome: Cents): number | null {
  return monthlyIncome > 0 ? monthlyPayments / monthlyIncome : null
}
