import { monthDiff, monthOf } from './dates'
import type { Cents, Goal, MonthKey, Saving, Transaction } from './types'

/** Effet d'un mouvement sur le solde d'une épargne : un versement l'augmente, un retrait le diminue. */
export function savingDelta(t: Pick<Transaction, 'type' | 'amount'>): Cents {
  return t.type === 'expense' ? t.amount : -t.amount
}

/** Solde actuel de chaque épargne (solde de départ + mouvements). */
export function savingBalances(savings: Saving[], transactions: Transaction[]): Map<number, Cents> {
  const balances = new Map(savings.map((s) => [s.id, s.initialBalance]))
  for (const t of transactions) {
    if (t.savingId == null || !balances.has(t.savingId)) continue
    balances.set(t.savingId, balances.get(t.savingId)! + savingDelta(t))
  }
  return balances
}

/** Solde total de l'épargne à la fin de chaque mois de `months` (triés par ordre croissant). */
export function savingsHistory(savings: Saving[], transactions: Transaction[], months: MonthKey[]): { month: MonthKey; total: Cents }[] {
  const ids = new Set(savings.map((s) => s.id))
  const initial = savings.reduce((sum, s) => sum + s.initialBalance, 0)
  const moves = transactions.filter((t) => t.savingId != null && ids.has(t.savingId))
  return months.map((month) => ({
    month,
    total: moves.reduce((sum, t) => (monthOf(t.date) <= month ? sum + savingDelta(t) : sum), initial)
  }))
}

/** Versé sur une épargne pendant un mois donné (net des retraits). */
export function savedInMonth(savingId: number, transactions: Transaction[], month: MonthKey): Cents {
  let sum = 0
  for (const t of transactions) if (t.savingId === savingId && monthOf(t.date) === month) sum += savingDelta(t)
  return sum
}

export interface GoalStatus {
  current: Cents
  remaining: Cents
  /** Avancement entre 0 et 1. */
  ratio: number
  done: boolean
  /** Mois restants jusqu'à l'échéance (mois courant inclus), ou null sans échéance. */
  monthsLeft: number | null
  /** Montant à mettre de côté chaque mois pour tenir l'échéance, ou null sans échéance. */
  monthlyNeeded: Cents | null
  late: boolean
}

/**
 * Avancement d'un objectif. `current` vaut le solde de l'épargne liée, sinon le montant saisi à la main.
 * Une échéance dépassée sans que l'objectif soit atteint est signalée par `late`.
 */
export function goalStatus(goal: Goal, balances: Map<number, Cents>, month: MonthKey): GoalStatus {
  const linked = goal.savingId !== null ? balances.get(goal.savingId) : undefined
  const current = Math.max(0, linked ?? goal.saved)
  const remaining = Math.max(0, goal.target - current)
  const done = remaining === 0
  const ratio = goal.target > 0 ? Math.min(1, current / goal.target) : 0
  if (goal.deadline === null) return { current, remaining, ratio, done, monthsLeft: null, monthlyNeeded: null, late: false }
  const monthsLeft = monthDiff(month, goal.deadline) + 1
  const late = !done && monthsLeft <= 0
  return {
    current,
    remaining,
    ratio,
    done,
    monthsLeft: Math.max(0, monthsLeft),
    monthlyNeeded: done ? 0 : Math.ceil(remaining / Math.max(1, monthsLeft)),
    late
  }
}
