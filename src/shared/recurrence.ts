import { addMonths, daysInMonth, monthDiff, monthOf } from './dates'
import type { ISODate, MonthKey, Recurring, TransactionInput } from './types'

/** Date d'occurrence dans un mois donné, ramenée au dernier jour si nécessaire (ex. 31 → 28 février). */
export function occurrenceDate(month: MonthKey, dayOfMonth: number): ISODate {
  const day = Math.min(Math.max(1, Math.floor(dayOfMonth)), daysInMonth(month))
  return `${month}-${String(day).padStart(2, '0')}`
}

/**
 * Mois pour lesquels une occurrence doit être générée, jusqu'à `upTo` inclus.
 * On reprend après `lastGenerated` (ou depuis `startMonth`), ce qui rend la génération idempotente :
 * une occurrence supprimée par l'utilisateur n'est pas recréée.
 */
export function monthsToGenerate(rec: Pick<Recurring, 'startMonth' | 'lastGenerated' | 'active'>, upTo: MonthKey): MonthKey[] {
  if (!rec.active) return []
  const from = rec.lastGenerated ? addMonths(rec.lastGenerated, 1) : rec.startMonth
  const first = monthDiff(rec.startMonth, from) < 0 ? rec.startMonth : from
  const count = monthDiff(first, upTo) + 1
  if (count <= 0) return []
  return Array.from({ length: count }, (_, i) => addMonths(first, i))
}

export interface GeneratedOccurrence {
  month: MonthKey
  transaction: TransactionInput
}

/**
 * Occurrences dues jusqu'à la date `today` incluse : une échéance du mois courant
 * n'est créée qu'une fois sa date atteinte (le salaire du 28 n'apparaît pas le 26).
 */
export function generateOccurrences(rec: Recurring, today: ISODate): GeneratedOccurrence[] {
  const months = monthsToGenerate(rec, monthOf(today))
  const last = months[months.length - 1]
  if (last && occurrenceDate(last, rec.dayOfMonth) > today) months.pop()
  return months.map((month) => ({
    month,
    transaction: {
      type: rec.type,
      amount: rec.amount,
      categoryId: rec.categoryId,
      date: occurrenceDate(month, rec.dayOfMonth),
      note: rec.note,
      accountId: rec.accountId ?? null,
      savingId: rec.savingId ?? null,
      debtId: rec.debtId ?? null
    }
  }))
}

/** Prochaine date d'occurrence à partir d'aujourd'hui (pour affichage). */
export function nextOccurrence(rec: Recurring, today: ISODate): ISODate {
  const month = today.slice(0, 7)
  const candidate = occurrenceDate(month, rec.dayOfMonth)
  const start = monthDiff(month, rec.startMonth) > 0 ? rec.startMonth : null
  if (start) return occurrenceDate(start, rec.dayOfMonth)
  return candidate >= today ? candidate : occurrenceDate(addMonths(month, 1), rec.dayOfMonth)
}
