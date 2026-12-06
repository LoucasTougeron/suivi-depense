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
  /** Compte ou moyen de paiement utilisé. */
  accountId: number | null
  /** Renseigné : mouvement d'épargne (dépense = versement, revenu = retrait). */
  savingId: number | null
  /** Renseigné : remboursement de crédit. */
  debtId: number | null
}

/** Liens facultatifs d'une transaction ou d'une récurrence. */
export interface Links {
  accountId?: number | null
  savingId?: number | null
  debtId?: number | null
}

export interface TransactionInput extends Links {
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
  accountId: number | null
  savingId: number | null
  debtId: number | null
}

export interface RecurringInput extends Links {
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
  /** Revenu mensuel prévu, pour comparer le prévu et le réel. */
  plannedIncome: Cents | null
}

export type AccountKind = 'checking' | 'card' | 'cash' | 'joint' | 'other'

/** Compte bancaire ou moyen de paiement. */
export interface Account {
  id: number
  name: string
  kind: AccountKind
  color: string
  sortOrder: number
}

export interface AccountInput {
  name: string
  kind: AccountKind
  color: string
}

/** Enveloppe d'épargne (livret, PEA, cagnotte…). */
export interface Saving {
  id: number
  name: string
  color: string
  /** Solde avant le premier mouvement saisi dans l'appli. */
  initialBalance: Cents
  /** Versement mensuel prévu, ou null. */
  monthly: Cents | null
  sortOrder: number
}

export interface SavingInput {
  name: string
  color: string
  initialBalance: Cents
  monthly: Cents | null
}

/** Objectif financier, éventuellement adossé à une épargne. */
export interface Goal {
  id: number
  name: string
  target: Cents
  /** Mois visé, ou null si sans échéance. */
  deadline: MonthKey | null
  /** Épargne dont le solde sert d'avancement ; sinon `saved` est saisi à la main. */
  savingId: number | null
  saved: Cents
  sortOrder: number
}

export interface GoalInput {
  name: string
  target: Cents
  deadline: MonthKey | null
  savingId: number | null
  saved: Cents
}

/** Crédit ou dette. */
export interface Debt {
  id: number
  name: string
  color: string
  /** Montant emprunté à l'origine. */
  amount: Cents
  /** Capital restant dû au début du suivi dans l'appli. */
  remainingStart: Cents
  /** Taux annuel en % (ex. 3.9). */
  rate: number
  /** Mensualité. */
  monthlyPayment: Cents
  sortOrder: number
}

export interface DebtInput {
  name: string
  color: string
  amount: Cents
  remainingStart: Cents
  rate: number
  monthlyPayment: Cents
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
