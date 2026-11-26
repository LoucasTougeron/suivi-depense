import { todayISO } from '@shared/dates'
import { DEFAULT_CATEGORIES, pickColor } from '@shared/defaults'
import { generateOccurrences } from '@shared/recurrence'
import type {
  Category,
  CategoryInput,
  ISODate,
  Recurring,
  RecurringInput,
  Settings,
  Transaction,
  TransactionFilter,
  TransactionInput
} from '@shared/types'
import { assertValid, validateCategory, validateRecurring, validateTransaction } from '@shared/validation'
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
}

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
  createdAt: r.created_at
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
  active: r.active === 1
})

const DEFAULT_SETTINGS: Settings = { currency: 'EUR', theme: 'system' }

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

  private normalizeTx(input: TransactionInput): TransactionInput {
    return { ...input, note: input.note.trim(), categoryId: input.categoryId ?? null }
  }

  createTransaction(input: TransactionInput, recurringId: number | null = null): Transaction {
    const clean = this.normalizeTx(input)
    assertValid(validateTransaction(clean))
    const info = this.db
      .prepare('INSERT INTO transactions (type, amount, category_id, date, note, recurring_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(clean.type, clean.amount, clean.categoryId, clean.date, clean.note, recurringId)
    return this.getTransaction(Number(info.lastInsertRowid))
  }

  updateTransaction(id: number, input: TransactionInput): Transaction {
    const clean = this.normalizeTx(input)
    assertValid(validateTransaction(clean))
    this.db
      .prepare('UPDATE transactions SET type = ?, amount = ?, category_id = ?, date = ?, note = ? WHERE id = ?')
      .run(clean.type, clean.amount, clean.categoryId, clean.date, clean.note, id)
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
    const categoryExists = tx.categoryId !== null && this.db.prepare('SELECT 1 FROM categories WHERE id = ?').get(tx.categoryId)
    const recurringExists = tx.recurringId !== null && this.db.prepare('SELECT 1 FROM recurring WHERE id = ?').get(tx.recurringId)
    this.db
      .prepare(
        'INSERT OR REPLACE INTO transactions (id, type, amount, category_id, date, note, recurring_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        tx.id,
        tx.type,
        tx.amount,
        categoryExists ? tx.categoryId : null,
        tx.date,
        tx.note,
        recurringExists ? tx.recurringId : null,
        tx.createdAt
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
    const clean = { ...input, note: input.note.trim() }
    assertValid(validateRecurring(clean))
    const info = this.db
      .prepare(
        'INSERT INTO recurring (type, amount, category_id, note, day_of_month, start_month, active) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(clean.type, clean.amount, clean.categoryId, clean.note, clean.dayOfMonth, clean.startMonth, clean.active ? 1 : 0)
    return this.getRecurring(Number(info.lastInsertRowid))
  }

  /**
   * Met à jour le modèle. Les occurrences déjà générées ne sont pas modifiées.
   * Si le mois de début est déplacé après la dernière génération, on reprend depuis ce mois.
   */
  updateRecurring(id: number, input: RecurringInput): Recurring {
    const clean = { ...input, note: input.note.trim() }
    assertValid(validateRecurring(clean))
    const current = this.getRecurring(id)
    const lastGenerated = current.lastGenerated && current.lastGenerated >= clean.startMonth ? current.lastGenerated : null
    this.db
      .prepare(
        'UPDATE recurring SET type = ?, amount = ?, category_id = ?, note = ?, day_of_month = ?, start_month = ?, active = ?, last_generated = ? WHERE id = ?'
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

  // ---------- Paramètres ----------

  getSettings(): Settings {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
    const stored = Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]))
    return { ...DEFAULT_SETTINGS, ...stored }
  }

  setSettings(patch: Partial<Settings>): Settings {
    const allowed: (keyof Settings)[] = ['currency', 'theme']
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

  /** Efface transactions, récurrences et catégories, puis recrée les catégories par défaut. Garde les paramètres. */
  resetData(): void {
    this.db.transaction(() => {
      this.db.exec('DELETE FROM transactions; DELETE FROM recurring; DELETE FROM categories;')
      this.db.exec("DELETE FROM sqlite_sequence WHERE name IN ('transactions','recurring','categories')")
      DEFAULT_CATEGORIES.forEach((c) => this.createCategory(c))
    })()
  }

  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)()
  }
}
