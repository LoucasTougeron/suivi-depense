import { isValidISODate, isValidMonth } from './dates'
import type { AccountInput, CategoryInput, DebtInput, GoalInput, Links, RecurringInput, SavingInput, TransactionInput } from './types'

export type ValidationErrors<T> = Partial<Record<keyof T, string>>

const MAX_AMOUNT = 1_000_000_000 * 100

function validateAmount(amount: number): string | undefined {
  if (!Number.isInteger(amount) || !Number.isFinite(amount)) return 'Montant invalide'
  if (amount <= 0) return 'Le montant doit être supérieur à 0'
  if (amount > MAX_AMOUNT) return 'Montant trop élevé'
  return undefined
}

export function validateTransaction(input: TransactionInput): ValidationErrors<TransactionInput> {
  const errors: ValidationErrors<TransactionInput> = {}
  const amount = validateAmount(input.amount)
  if (amount) errors.amount = amount
  if (input.type !== 'expense' && input.type !== 'income') errors.type = 'Type invalide'
  if (!isValidISODate(input.date)) errors.date = 'Date invalide'
  if (input.note.length > 500) errors.note = 'Note trop longue (500 caractères max.)'
  const links = validateLinks(input)
  if (links) errors.type = links
  return errors
}

/** Un mouvement ne peut pas être à la fois une épargne et un remboursement ; un remboursement est une sortie. */
function validateLinks(input: Links & { type: string }): string | undefined {
  if (input.savingId != null && input.debtId != null) return 'Choisissez une épargne ou un crédit, pas les deux'
  if (input.debtId != null && input.type !== 'expense') return 'Un remboursement de crédit est une dépense'
  return undefined
}

export function validateRecurring(input: RecurringInput): ValidationErrors<RecurringInput> {
  const errors: ValidationErrors<RecurringInput> = {}
  const amount = validateAmount(input.amount)
  if (amount) errors.amount = amount
  if (!Number.isInteger(input.dayOfMonth) || input.dayOfMonth < 1 || input.dayOfMonth > 31)
    errors.dayOfMonth = 'Jour entre 1 et 31'
  if (!isValidMonth(input.startMonth)) errors.startMonth = 'Mois de début invalide'
  if (!input.note.trim()) errors.note = 'Donnez un nom (ex. Loyer)'
  const links = validateLinks(input)
  if (links) errors.type = links
  return errors
}

export function validateCategory(input: CategoryInput): ValidationErrors<CategoryInput> {
  const errors: ValidationErrors<CategoryInput> = {}
  if (!input.name.trim()) errors.name = 'Le nom est requis'
  else if (input.name.length > 40) errors.name = '40 caractères maximum'
  if (!/^#[0-9a-fA-F]{6}$/.test(input.color)) errors.color = 'Couleur invalide'
  if (input.budget !== null) {
    if (!Number.isInteger(input.budget) || input.budget <= 0) errors.budget = 'Le budget doit être supérieur à 0'
  }
  return errors
}

const COLOR = /^#[0-9a-fA-F]{6}$/
const isAmount = (n: number, min = 0): boolean => Number.isInteger(n) && n >= min && n <= MAX_AMOUNT

function validateName(name: string): string | undefined {
  if (!name.trim()) return 'Le nom est requis'
  if (name.length > 40) return '40 caractères maximum'
  return undefined
}

export function validateAccount(input: AccountInput): ValidationErrors<AccountInput> {
  const errors: ValidationErrors<AccountInput> = {}
  const name = validateName(input.name)
  if (name) errors.name = name
  if (!COLOR.test(input.color)) errors.color = 'Couleur invalide'
  if (!['checking', 'card', 'cash', 'joint', 'other'].includes(input.kind)) errors.kind = 'Type invalide'
  return errors
}

export function validateSaving(input: SavingInput): ValidationErrors<SavingInput> {
  const errors: ValidationErrors<SavingInput> = {}
  const name = validateName(input.name)
  if (name) errors.name = name
  if (!COLOR.test(input.color)) errors.color = 'Couleur invalide'
  if (!isAmount(input.initialBalance)) errors.initialBalance = 'Solde de départ invalide'
  if (input.monthly !== null && !isAmount(input.monthly, 1)) errors.monthly = 'Le versement doit être supérieur à 0'
  return errors
}

export function validateGoal(input: GoalInput): ValidationErrors<GoalInput> {
  const errors: ValidationErrors<GoalInput> = {}
  const name = validateName(input.name)
  if (name) errors.name = name
  if (!isAmount(input.target, 1)) errors.target = 'Le montant visé doit être supérieur à 0'
  if (input.deadline !== null && !isValidMonth(input.deadline)) errors.deadline = 'Échéance invalide'
  if (!isAmount(input.saved)) errors.saved = 'Montant invalide'
  return errors
}

export function validateDebt(input: DebtInput): ValidationErrors<DebtInput> {
  const errors: ValidationErrors<DebtInput> = {}
  const name = validateName(input.name)
  if (name) errors.name = name
  if (!COLOR.test(input.color)) errors.color = 'Couleur invalide'
  if (!isAmount(input.amount, 1)) errors.amount = 'Le montant emprunté doit être supérieur à 0'
  if (!isAmount(input.remainingStart)) errors.remainingStart = 'Capital restant invalide'
  else if (input.remainingStart > input.amount) errors.remainingStart = 'Le capital restant dépasse le montant emprunté'
  if (!Number.isFinite(input.rate) || input.rate < 0 || input.rate > 100) errors.rate = 'Taux entre 0 et 100 %'
  if (!isAmount(input.monthlyPayment, 1)) errors.monthlyPayment = 'La mensualité doit être supérieure à 0'
  return errors
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0
}

export class ValidationError extends Error {
  constructor(public readonly errors: Record<string, string | undefined>) {
    super(Object.values(errors).filter(Boolean).join(', '))
    this.name = 'ValidationError'
  }
}

export function assertValid(errors: Record<string, string | undefined>): void {
  if (hasErrors(errors)) throw new ValidationError(errors)
}
