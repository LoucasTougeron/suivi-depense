import { todayISO } from '@shared/dates'
import { DEFAULT_ACCOUNT, DEFAULT_CATEGORIES, pickColor } from '@shared/defaults'
import { generateOccurrences } from '@shared/recurrence'
import type {
  Account,
  AccountInput,
  Category,
  CategoryInput,
  Debt,
  DebtInput,
  Goal,
  GoalInput,
  ISODate,
  Links,
  Recurring,
  RecurringInput,
  Saving,
  SavingInput,
  Settings,
  Transaction,
  TransactionFilter,
  TransactionInput
} from '@shared/types'
import {
  assertValid,
  validateAccount,
  validateCategory,
  validateDebt,
  validateGoal,
  validateRecurring,
  validateSaving,
  validateTransaction
} from '@shared/validation'
import type { DB } from './db'

interface CategoryRow {
  id: number
  name: string
  color: string
  icon: string
  budget: number | null
  sort_order: number
}

interface TransactionRow {
  id: number
  type: 'expense' | 'income'
  amount: number
  category_id: number | null
  date: string
  note: string
  recurring_id: number | null
  created_at: string
  account_id: number | null
  saving_id: number | null
  debt_id: number | null
}

interface RecurringRow {
  id: number
  type: 'expense' | 'income'
  amount: number
  category_id: number | null
  note: string
  day_of_month: number
  start_month: string
  last_generated: string | null
  active: number
  account_id: number | null
  saving_id: number | null
  debt_id: number | null
}

interface AccountRow {
  id: number
  name: string
  kind: Account['kind']
  color: string
  sort_order: number
}

interface SavingRow {
  id: number
  name: string
  color: string
  initial_balance: number
  monthly: number | null
  sort_order: number
}

interface GoalRow {
  id: number
  name: string
  target: number
  deadline: string | null
  saving_id: number | null
  saved: number
  sort_order: number
}

interface DebtRow {
  id: number
  name: string
  color: string
  amount: number
  remaining_start: number
  rate: number
  monthly_payment: number
  sort_order: number
}

const toAccount = (r: AccountRow): Account => ({ id: r.id, name: r.name, kind: r.kind, color: r.color, sortOrder: r.sort_order })

const toSaving = (r: SavingRow): Saving => ({
  id: r.id,
  name: r.name,
  color: r.color,
  initialBalance: r.initial_balance,
  monthly: r.monthly,
  sortOrder: r.sort_order
})

const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  name: r.name,
  target: r.target,
  deadline: r.deadline,
  savingId: r.saving_id,
  saved: r.saved,
  sortOrder: r.sort_order
})

const toDebt = (r: DebtRow): Debt => ({
  id: r.id,
  name: r.name,
  color: r.color,
  amount: r.amount,
  remainingStart: r.remaining_start,
  rate: r.rate,
  monthlyPayment: r.monthly_payment,
  sortOrder: r.sort_order
})

type Table = 'accounts' | 'savings' | 'goals' | 'debts'

const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  color: r.color,
  icon: r.icon,
  budget: r.budget,
  sortOrder: r.sort_order
})

const toTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  type: r.type,
  amount: r.amount,
  categoryId: r.category_id,
  date: r.date,
  note: r.note,
  recurringId: r.recurring_id,
  createdAt: r.created_at,
  accountId: r.account_id,
  savingId: r.saving_id,
  debtId: r.debt_id
})

const toRecurring = (r: RecurringRow): Recurring => ({
  id: r.id,
  type: r.type,
  amount: r.amount,
  categoryId: r.category_id,
  note: r.note,
  dayOfMonth: r.day_of_month,
  startMonth: r.start_month,
  lastGenerated: r.last_generated,
  active: r.active === 1,
  accountId: r.account_id,
  savingId: r.saving_id,
  debtId: r.debt_id
})

const DEFAULT_SETTINGS: Settings = { currency: 'EUR', theme: 'system', plannedIncome: null }

/** Liens normalisés : un mouvement d'épargne ou de crédit n'a pas de catégorie. */
function links<T extends Links & { categoryId: number | null }>(input: T): T & Required<Links> {
  const savingId = input.savingId ?? null
  const debtId = input.debtId ?? null
  return {
    ...input,
    accountId: input.accountId ?? null,
    savingId,
    debtId,
    categoryId: savingId !== null || debtId !== null ? null : (input.categoryId ?? null)
  }
}

/** Accès aux données. Toutes les écritures sont validées ici, même si l'interface valide déjà. */
export class Repository {
  constructor(private readonly db: DB) {}

  // ---------- Catégories ----------

  listCategories(): Category[] {
    const rows = this.db.prepare('SELECT * FROM categories ORDER BY sort_order, id').all() as CategoryRow[]
    return rows.map(toCategory)
  }

  getCategory(id: number): Category {
    const row = this.db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as CategoryRow | undefined
    if (!row) throw new Error('Catégorie introuvable')
    return toCategory(row)
  }

  createCategory(input: CategoryInput): Category {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateCategory(clean))
    const order = (this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM categories').get() as { n: number }).n
    const info = this.db
      .prepare('INSERT INTO categories (name, color, icon, budget, sort_order) VALUES (?, ?, ?, ?, ?)')
      .run(clean.name, clean.color, clean.icon, clean.budget, order)
    return this.getCategory(Number(info.lastInsertRowid))
  }

  updateCategory(id: number, input: CategoryInput): Category {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateCategory(clean))
    this.db
      .prepare('UPDATE categories SET name = ?, color = ?, icon = ?, budget = ? WHERE id = ?')
      .run(clean.name, clean.color, clean.icon, clean.budget, id)
    return this.getCategory(id)
  }

  /** Les transactions associées deviennent « Sans catégorie » (ON DELETE SET NULL). */
  removeCategory(id: number): void {
    this.db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  }

  categoryUsage(id: number): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?').get(id) as { n: number }).n
  }

  findOrCreateCategory(name: string): { category: Category; created: boolean } {
    const trimmed = name.trim()
    const existing = this.db
      .prepare('SELECT * FROM categories WHERE name = ? COLLATE NOCASE')
      .get(trimmed) as CategoryRow | undefined
    if (existing) return { category: toCategory(existing), created: false }
    const used = this.listCategories().map((c) => c.color)
    return { category: this.createCategory({ name: trimmed, color: pickColor(used), icon: 'tag', budget: null }), created: true }
  }

  // ---------- Transactions ----------

  listTransactions(filter: TransactionFilter = {}): Transaction[] {
    const where: string[] = []
    const params: string[] = []
    if (filter.from) {
      where.push('date >= ?')
      params.push(filter.from)
    }
    if (filter.to) {
      where.push('date <= ?')
      params.push(filter.to)
    }
    const sql = `SELECT * FROM transactions ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY date DESC, id DESC`
    return (this.db.prepare(sql).all(...params) as TransactionRow[]).map(toTransaction)
  }

  getTransaction(id: number): Transaction {
    const row = this.db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as TransactionRow | undefined
    if (!row) throw new Error('Transaction introuvable')
    return toTransaction(row)
  }

  private normalizeTx(input: TransactionInput): TransactionInput & Required<Links> {
    return links({ ...input, note: input.note.trim() })
  }

  createTransaction(input: TransactionInput, recurringId: number | null = null): Transaction {
    const clean = this.normalizeTx(input)
    assertValid(validateTransaction(clean))
    const info = this.db
      .prepare(
        'INSERT INTO transactions (type, amount, category_id, date, note, recurring_id, account_id, saving_id, debt_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(clean.type, clean.amount, clean.categoryId, clean.date, clean.note, recurringId, clean.accountId, clean.savingId, clean.debtId)
    return this.getTransaction(Number(info.lastInsertRowid))
  }

  updateTransaction(id: number, input: TransactionInput): Transaction {
    const clean = this.normalizeTx(input)
    assertValid(validateTransaction(clean))
    this.db
      .prepare(
        'UPDATE transactions SET type = ?, amount = ?, category_id = ?, date = ?, note = ?, account_id = ?, saving_id = ?, debt_id = ? WHERE id = ?'
      )
      .run(clean.type, clean.amount, clean.categoryId, clean.date, clean.note, clean.accountId, clean.savingId, clean.debtId, id)
    return this.getTransaction(id)
  }

  removeTransaction(id: number): Transaction {
    const tx = this.getTransaction(id)
    this.db.prepare('DELETE FROM transactions WHERE id = ?').run(id)
    return tx
  }

  /** Réinsère une transaction supprimée (annulation), avec son identifiant d'origine. */
  restoreTransaction(tx: Transaction): Transaction {
    assertValid(validateTransaction(tx))
    // Une référence disparue entre-temps est abandonnée plutôt que de faire échouer la restauration.
    const ref = (table: string, id: number | null | undefined): number | null =>
      id != null && this.db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id) ? id : null
    this.db
      .prepare(
        'INSERT OR REPLACE INTO transactions (id, type, amount, category_id, date, note, recurring_id, created_at, account_id, saving_id, debt_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        tx.id,
        tx.type,
        tx.amount,
        ref('categories', tx.categoryId),
        tx.date,
        tx.note,
        ref('recurring', tx.recurringId),
        tx.createdAt,
        ref('accounts', tx.accountId),
        ref('savings', tx.savingId),
        ref('debts', tx.debtId)
      )
    return this.getTransaction(tx.id)
  }

  // ---------- Récurrences ----------

  listRecurring(): Recurring[] {
    return (this.db.prepare('SELECT * FROM recurring ORDER BY day_of_month, id').all() as RecurringRow[]).map(toRecurring)
  }

  getRecurring(id: number): Recurring {
    const row = this.db.prepare('SELECT * FROM recurring WHERE id = ?').get(id) as RecurringRow | undefined
    if (!row) throw new Error('Récurrence introuvable')
    return toRecurring(row)
  }

  createRecurring(input: RecurringInput): Recurring {
    const clean = links({ ...input, note: input.note.trim() })
    assertValid(validateRecurring(clean))
    const info = this.db
      .prepare(
        'INSERT INTO recurring (type, amount, category_id, note, day_of_month, start_month, active, account_id, saving_id, debt_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        clean.type,
        clean.amount,
        clean.categoryId,
        clean.note,
        clean.dayOfMonth,
        clean.startMonth,
        clean.active ? 1 : 0,
        clean.accountId,
        clean.savingId,
        clean.debtId
      )
    return this.getRecurring(Number(info.lastInsertRowid))
  }

  /**
   * Met à jour le modèle. Les occurrences déjà générées ne sont pas modifiées.
   * Si le mois de début est déplacé après la dernière génération, on reprend depuis ce mois.
   */
  updateRecurring(id: number, input: RecurringInput): Recurring {
    const clean = links({ ...input, note: input.note.trim() })
    assertValid(validateRecurring(clean))
    const current = this.getRecurring(id)
    const lastGenerated = current.lastGenerated && current.lastGenerated >= clean.startMonth ? current.lastGenerated : null
    this.db
      .prepare(
        'UPDATE recurring SET type = ?, amount = ?, category_id = ?, note = ?, day_of_month = ?, start_month = ?, active = ?, last_generated = ?, account_id = ?, saving_id = ?, debt_id = ? WHERE id = ?'
      )
      .run(
        clean.type,
        clean.amount,
        clean.categoryId,
        clean.note,
        clean.dayOfMonth,
        clean.startMonth,
        clean.active ? 1 : 0,
        lastGenerated,
        clean.accountId,
        clean.savingId,
        clean.debtId,
        id
      )
    return this.getRecurring(id)
  }

  /** Supprime le modèle ; les transactions déjà générées sont conservées. */
  removeRecurring(id: number): void {
    this.db.prepare('DELETE FROM recurring WHERE id = ?').run(id)
  }

  /** Crée les occurrences échues jusqu'à `today` inclus. Idempotent. */
  generateRecurring(today: ISODate = todayISO()): number {
    let created = 0
    const setLast = this.db.prepare('UPDATE recurring SET last_generated = ? WHERE id = ?')
    this.db.transaction(() => {
      for (const rec of this.listRecurring()) {
        const occurrences = generateOccurrences(rec, today)
        for (const occ of occurrences) {
          this.createTransaction(occ.transaction, rec.id)
          created++
        }
        if (occurrences.length) setLast.run(occurrences[occurrences.length - 1].month, rec.id)
      }
    })()
    return created
  }

  // ---------- Comptes, épargnes, objectifs, crédits ----------

  private rows<R>(table: Table): R[] {
    return this.db.prepare(`SELECT * FROM ${table} ORDER BY sort_order, id`).all() as R[]
  }

  private row<R>(table: Table, id: number, missing: string): R {
    const row = this.db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) as R | undefined
    if (!row) throw new Error(missing)
    return row
  }

  private nextOrder(table: Table): number {
    return (this.db.prepare(`SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM ${table}`).get() as { n: number }).n
  }

  /** Nombre de transactions liées par la colonne donnée. */
  private usage(column: 'account_id' | 'saving_id' | 'debt_id', id: number): number {
    return (this.db.prepare(`SELECT COUNT(*) AS n FROM transactions WHERE ${column} = ?`).get(id) as { n: number }).n
  }

  listAccounts(): Account[] {
    return this.rows<AccountRow>('accounts').map(toAccount)
  }

  getAccount(id: number): Account {
    return toAccount(this.row<AccountRow>('accounts', id, 'Compte introuvable'))
  }

  createAccount(input: AccountInput): Account {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateAccount(clean))
    const info = this.db
      .prepare('INSERT INTO accounts (name, kind, color, sort_order) VALUES (?, ?, ?, ?)')
      .run(clean.name, clean.kind, clean.color, this.nextOrder('accounts'))
    return this.getAccount(Number(info.lastInsertRowid))
  }

  updateAccount(id: number, input: AccountInput): Account {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateAccount(clean))
    this.db.prepare('UPDATE accounts SET name = ?, kind = ?, color = ? WHERE id = ?').run(clean.name, clean.kind, clean.color, id)
    return this.getAccount(id)
  }

  /** Les transactions associées restent, sans compte (ON DELETE SET NULL). */
  removeAccount(id: number): void {
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(id)
  }

  accountUsage(id: number): number {
    return this.usage('account_id', id)
  }

  findOrCreateAccount(name: string): Account {
    const trimmed = name.trim()
    const existing = this.db.prepare('SELECT * FROM accounts WHERE name = ? COLLATE NOCASE').get(trimmed) as AccountRow | undefined
    if (existing) return toAccount(existing)
    return this.createAccount({ name: trimmed.slice(0, 40), kind: 'other', color: pickColor(this.listAccounts().map((a) => a.color)) })
  }

  listSavings(): Saving[] {
    return this.rows<SavingRow>('savings').map(toSaving)
  }

  getSaving(id: number): Saving {
    return toSaving(this.row<SavingRow>('savings', id, 'Épargne introuvable'))
  }

  createSaving(input: SavingInput): Saving {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateSaving(clean))
    const info = this.db
      .prepare('INSERT INTO savings (name, color, initial_balance, monthly, sort_order) VALUES (?, ?, ?, ?, ?)')
      .run(clean.name, clean.color, clean.initialBalance, clean.monthly, this.nextOrder('savings'))
    return this.getSaving(Number(info.lastInsertRowid))
  }

  updateSaving(id: number, input: SavingInput): Saving {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateSaving(clean))
    this.db
      .prepare('UPDATE savings SET name = ?, color = ?, initial_balance = ?, monthly = ? WHERE id = ?')
      .run(clean.name, clean.color, clean.initialBalance, clean.monthly, id)
    return this.getSaving(id)
  }

  /** Supprime aussi les mouvements et récurrences liés ; les objectifs adossés sont détachés. */
  removeSaving(id: number): void {
    this.db.prepare('DELETE FROM savings WHERE id = ?').run(id)
  }

  savingUsage(id: number): number {
    return this.usage('saving_id', id)
  }

  listGoals(): Goal[] {
    return this.rows<GoalRow>('goals').map(toGoal)
  }

  getGoal(id: number): Goal {
    return toGoal(this.row<GoalRow>('goals', id, 'Objectif introuvable'))
  }

  createGoal(input: GoalInput): Goal {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateGoal(clean))
    const info = this.db
      .prepare('INSERT INTO goals (name, target, deadline, saving_id, saved, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
      .run(clean.name, clean.target, clean.deadline, clean.savingId, clean.saved, this.nextOrder('goals'))
    return this.getGoal(Number(info.lastInsertRowid))
  }

  updateGoal(id: number, input: GoalInput): Goal {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateGoal(clean))
    this.db
      .prepare('UPDATE goals SET name = ?, target = ?, deadline = ?, saving_id = ?, saved = ? WHERE id = ?')
      .run(clean.name, clean.target, clean.deadline, clean.savingId, clean.saved, id)
    return this.getGoal(id)
  }

  removeGoal(id: number): void {
    this.db.prepare('DELETE FROM goals WHERE id = ?').run(id)
  }

  listDebts(): Debt[] {
    return this.rows<DebtRow>('debts').map(toDebt)
  }

  getDebt(id: number): Debt {
    return toDebt(this.row<DebtRow>('debts', id, 'Crédit introuvable'))
  }

  createDebt(input: DebtInput): Debt {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateDebt(clean))
    const info = this.db
      .prepare('INSERT INTO debts (name, color, amount, remaining_start, rate, monthly_payment, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(clean.name, clean.color, clean.amount, clean.remainingStart, clean.rate, clean.monthlyPayment, this.nextOrder('debts'))
    return this.getDebt(Number(info.lastInsertRowid))
  }

  updateDebt(id: number, input: DebtInput): Debt {
    const clean = { ...input, name: input.name.trim() }
    assertValid(validateDebt(clean))
    this.db
      .prepare('UPDATE debts SET name = ?, color = ?, amount = ?, remaining_start = ?, rate = ?, monthly_payment = ? WHERE id = ?')
      .run(clean.name, clean.color, clean.amount, clean.remainingStart, clean.rate, clean.monthlyPayment, id)
    return this.getDebt(id)
  }

  /** Supprime aussi les remboursements et récurrences liés. */
  removeDebt(id: number): void {
    this.db.prepare('DELETE FROM debts WHERE id = ?').run(id)
  }

  debtUsage(id: number): number {
    return this.usage('debt_id', id)
  }

  // ---------- Paramètres ----------

  getSettings(): Settings {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
    const stored = Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]))
    return { ...DEFAULT_SETTINGS, ...stored }
  }

  setSettings(patch: Partial<Settings>): Settings {
    if (patch.plannedIncome != null && (!Number.isInteger(patch.plannedIncome) || patch.plannedIncome <= 0))
      throw new Error('Le revenu prévu doit être supérieur à 0')
    const allowed: (keyof Settings)[] = ['currency', 'theme', 'plannedIncome']
    const upsert = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    this.db.transaction(() => {
      for (const key of allowed) {
        if (patch[key] !== undefined) upsert.run(key, JSON.stringify(patch[key]))
      }
    })()
    return this.getSettings()
  }

  // ---------- Données ----------

  /** Efface toutes les données, puis recrée les catégories et le compte par défaut. Garde thème et devise. */
  resetData(): void {
    this.db.transaction(() => {
      const tables = ['transactions', 'recurring', 'goals', 'savings', 'debts', 'accounts', 'categories']
      for (const t of tables) this.db.exec(`DELETE FROM ${t}`)
      this.db.exec(`DELETE FROM sqlite_sequence WHERE name IN (${tables.map((t) => `'${t}'`).join(',')})`)
      this.db.prepare("DELETE FROM settings WHERE key = 'plannedIncome'").run()
      DEFAULT_CATEGORIES.forEach((c) => this.createCategory(c))
      this.createAccount(DEFAULT_ACCOUNT)
    })()
  }

  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)()
  }
}
