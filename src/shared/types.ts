/** Montants stockés en centimes (entiers) pour éviter les erreurs d'arrondi. */
export type Cents = number

/** Date au format ISO `YYYY-MM-DD`. */
export type ISODate = string

/** Mois au format `YYYY-MM`. */
export type MonthKey = string

export type TransactionType = 'expense' | 'income'

export interface Category {
  id: number
  name: string
  color: string
  icon: string
  /** Budget mensuel en centimes, ou null si aucun budget. */
  budget: Cents | null
  sortOrder: number
}

export interface Transaction {
  id: number
  type: TransactionType
  amount: Cents
  categoryId: number | null
  date: ISODate
  note: string
  recurringId: number | null
  createdAt: string
}

export interface TransactionInput {
  type: TransactionType
  amount: Cents
  categoryId: number | null
  date: ISODate
  note: string
}

export interface Recurring {
  id: number
  type: TransactionType
  amount: Cents
  categoryId: number | null
  note: string
  /** Jour du mois (1–31). Ramené au dernier jour si le mois est plus court. */
  dayOfMonth: number
  startMonth: MonthKey
  /** Dernier mois pour lequel une occurrence a été générée. */
  lastGenerated: MonthKey | null
  active: boolean
}

export interface RecurringInput {
  type: TransactionType
  amount: Cents
  categoryId: number | null
  note: string
  dayOfMonth: number
  startMonth: MonthKey
  active: boolean
}

export interface CategoryInput {
  name: string
  color: string
  icon: string
  budget: Cents | null
}

export type ThemePreference = 'system' | 'light' | 'dark'

export interface Settings {
  currency: string
  theme: ThemePreference
}

export interface TransactionFilter {
  from?: ISODate
  to?: ISODate
}

export interface ImportResult {
  imported: number
  skipped: number
  createdCategories: number
  errors: string[]
}
