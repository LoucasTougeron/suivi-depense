import { isValidISODate, isValidMonth } from './dates'
import type { CategoryInput, RecurringInput, TransactionInput } from './types'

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
  return errors
}

export function validateRecurring(input: RecurringInput): ValidationErrors<RecurringInput> {
  const errors: ValidationErrors<RecurringInput> = {}
  const amount = validateAmount(input.amount)
  if (amount) errors.amount = amount
  if (!Number.isInteger(input.dayOfMonth) || input.dayOfMonth < 1 || input.dayOfMonth > 31)
    errors.dayOfMonth = 'Jour entre 1 et 31'
  if (!isValidMonth(input.startMonth)) errors.startMonth = 'Mois de début invalide'
  if (!input.note.trim()) errors.note = 'Donnez un nom (ex. Loyer)'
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
