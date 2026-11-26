import type { ISODate, MonthKey } from './types'

const pad = (n: number): string => String(n).padStart(2, '0')

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): ISODate {
  return toISODate(new Date())
}

export function monthOf(date: ISODate): MonthKey {
  return date.slice(0, 7)
}

export function currentMonth(): MonthKey {
  return monthOf(todayISO())
}

export function parseMonth(month: MonthKey): { year: number; month: number } {
  const [y, m] = month.split('-').map(Number)
  return { year: y, month: m }
}

export function addMonths(month: MonthKey, delta: number): MonthKey {
  const { year, month: m } = parseMonth(month)
  const index = year * 12 + (m - 1) + delta
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`
}

/** Nombre de mois entre a et b (b - a). */
export function monthDiff(a: MonthKey, b: MonthKey): number {
  const pa = parseMonth(a)
  const pb = parseMonth(b)
  return (pb.year - pa.year) * 12 + (pb.month - pa.month)
}

export function daysInMonth(month: MonthKey): number {
  const { year, month: m } = parseMonth(month)
  return new Date(year, m, 0).getDate()
}

export function firstDay(month: MonthKey): ISODate {
  return `${month}-01`
}

export function lastDay(month: MonthKey): ISODate {
  return `${month}-${pad(daysInMonth(month))}`
}

/** Vérifie qu'une chaîne est une date `YYYY-MM-DD` réelle (pas de 31 février). */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1) return false
  return d <= new Date(y, m, 0).getDate()
}

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

/** Liste des n mois se terminant par `end` (inclus), du plus ancien au plus récent. */
export function monthRange(end: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, i) => addMonths(end, i - count + 1))
}
