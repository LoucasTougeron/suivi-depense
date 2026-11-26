import { parseMonth } from '@shared/dates'
import type { ISODate, MonthKey } from '@shared/types'

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const shortMonthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

const toDate = (iso: ISODate): Date => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const monthDate = (month: MonthKey): Date => {
  const { year, month: m } = parseMonth(month)
  return new Date(year, m - 1, 1)
}

/** « Novembre 2026 » */
export const formatMonth = (month: MonthKey): string => capitalize(monthFmt.format(monthDate(month)))

/** « nov. » */
export const formatShortMonth = (month: MonthKey): string => shortMonthFmt.format(monthDate(month)).replace('.', '')

/** « Jeudi 26 novembre » */
export const formatDayHeading = (iso: ISODate): string => capitalize(dayFmt.format(toDate(iso)))

/** « 26 nov. 2026 » */
export const formatDate = (iso: ISODate): string => dateFmt.format(toDate(iso))
