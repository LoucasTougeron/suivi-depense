import Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { migrate } from '../src/main/db'
import { loadDemoData } from '../src/main/demo'
import { Repository } from '../src/main/repo'

let repo: Repository

beforeEach(() => {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  repo = new Repository(db)
})

describe('Repository', () => {
  it('crée les 10 catégories par défaut', () => {
    expect(repo.listCategories().map((c) => c.name)).toEqual([
      'Logement',
      'Courses',
      'Transport',
      'Restaurants',
      'Loisirs',
      'Santé',
      'Abonnements',
      'Shopping',
      'Voyages',
      'Autre'
    ])
  })

  it('refuse une transaction invalide', () => {
    expect(() => repo.createTransaction({ type: 'expense', amount: 0, categoryId: null, date: '2026-11-01', note: '' })).toThrow()
    expect(() => repo.createTransaction({ type: 'expense', amount: 10, categoryId: null, date: '2026-02-30', note: '' })).toThrow()
  })

  it('supprime puis restaure une transaction avec le même id', () => {
    const t = repo.createTransaction({ type: 'expense', amount: 1000, categoryId: 1, date: '2026-11-01', note: 'Test' })
    const removed = repo.removeTransaction(t.id)
    expect(repo.listTransactions()).toHaveLength(0)
    expect(repo.restoreTransaction(removed)).toEqual(t)
  })

  it('génère les récurrences une seule fois, même relancé', () => {
    repo.createRecurring({ type: 'expense', amount: 95000, categoryId: 1, note: 'Loyer', dayOfMonth: 31, startMonth: '2026-01', active: true })
    expect(repo.generateRecurring('2026-03-31')).toBe(3)
    expect(repo.generateRecurring('2026-03-31')).toBe(0)
    expect(repo.listTransactions().map((t) => t.date)).toEqual(['2026-03-31', '2026-02-28', '2026-01-31'])

    // Une occurrence supprimée n'est pas recréée
    const feb = repo.listTransactions().find((t) => t.date === '2026-02-28')!
    repo.removeTransaction(feb.id)
    expect(repo.generateRecurring('2026-04-30')).toBe(1)
    expect(repo.listTransactions()).toHaveLength(3)
  })

  it('met les transactions en « sans catégorie » quand on supprime la catégorie', () => {
    const t = repo.createTransaction({ type: 'expense', amount: 1000, categoryId: 2, date: '2026-11-01', note: '' })
    expect(repo.categoryUsage(2)).toBe(1)
    repo.removeCategory(2)
    expect(repo.getTransaction(t.id).categoryId).toBeNull()
  })

  it('filtre les transactions par période', () => {
    for (const date of ['2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01'])
      repo.createTransaction({ type: 'expense', amount: 100, categoryId: null, date, note: '' })
    expect(repo.listTransactions({ from: '2026-11-01', to: '2026-11-30' })).toHaveLength(2)
  })

  it('enregistre les paramètres', () => {
    expect(repo.getSettings()).toEqual({ currency: 'EUR', theme: 'system', plannedIncome: null })
    expect(repo.setSettings({ theme: 'dark', plannedIncome: 285000 })).toEqual({ currency: 'EUR', theme: 'dark', plannedIncome: 285000 })
    expect(() => repo.setSettings({ plannedIncome: -1 })).toThrow()
  })

  it('crée un compte par défaut et y rattache les nouvelles transactions demandées', () => {
    const [account] = repo.listAccounts()
    expect(account.name).toBe('Compte courant')
    const t = repo.createTransaction({ type: 'expense', amount: 1000, categoryId: 1, date: '2026-11-01', note: '', accountId: account.id })
    expect(t.accountId).toBe(account.id)
    expect(repo.accountUsage(account.id)).toBe(1)
    repo.removeAccount(account.id)
    expect(repo.getTransaction(t.id).accountId).toBeNull()
  })

  it('rattache les données existantes au compte par défaut lors de la migration', () => {
    const db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    db.exec(`
      CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, color TEXT NOT NULL, icon TEXT NOT NULL, budget INTEGER, sort_order INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE recurring (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, amount INTEGER NOT NULL, category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL, note TEXT NOT NULL DEFAULT '', day_of_month INTEGER NOT NULL, start_month TEXT NOT NULL, last_generated TEXT, active INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, amount INTEGER NOT NULL, category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL, date TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', recurring_id INTEGER REFERENCES recurring(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      INSERT INTO transactions (type, amount, date) VALUES ('expense', 1200, '2026-10-03');
      INSERT INTO settings (key, value) VALUES ('theme', '"dark"');
    `)
    db.pragma('user_version = 1')
    migrate(db)
    const old = new Repository(db)
    const [t] = old.listTransactions()
    expect(t).toMatchObject({ amount: 1200, accountId: old.listAccounts()[0].id, savingId: null, debtId: null })
    expect(old.getSettings().theme).toBe('dark')
  })

  it('un mouvement d’épargne ou de crédit n’a pas de catégorie et disparaît avec son épargne', () => {
    const saving = repo.createSaving({ name: 'Livret A', color: '#10b981', initialBalance: 100000, monthly: null })
    const debt = repo.createDebt({ name: 'Prêt', color: '#f43f5e', amount: 500000, remainingStart: 400000, rate: 3, monthlyPayment: 20000 })
    const goal = repo.createGoal({ name: 'Voyage', target: 300000, deadline: '2027-06', savingId: saving.id, saved: 0 })
    const t = repo.createTransaction({ type: 'expense', amount: 5000, categoryId: 1, date: '2026-11-01', note: '', savingId: saving.id })
    expect(t.categoryId).toBeNull()
    expect(() => repo.createTransaction({ type: 'income', amount: 5000, categoryId: null, date: '2026-11-01', note: '', debtId: debt.id })).toThrow()
    expect(() => repo.createTransaction({ type: 'expense', amount: 5000, categoryId: null, date: '2026-11-01', note: '', debtId: debt.id, savingId: saving.id })).toThrow()
    repo.createRecurring({ type: 'expense', amount: 20000, categoryId: null, note: 'Mensualité', dayOfMonth: 5, startMonth: '2026-10', active: true, debtId: debt.id })
    expect(repo.generateRecurring('2026-11-30')).toBe(2)
    expect(repo.debtUsage(debt.id)).toBe(2)

    repo.removeSaving(saving.id)
    expect(repo.listTransactions().every((x) => x.savingId === null)).toBe(true)
    expect(repo.listTransactions()).toHaveLength(2)
    expect(repo.getGoal(goal.id).savingId).toBeNull()
    repo.removeDebt(debt.id)
    expect(repo.listTransactions()).toHaveLength(0)
    expect(repo.listRecurring()).toHaveLength(0)
  })

  it('refuse un crédit ou une épargne incohérents', () => {
    expect(() => repo.createDebt({ name: 'Prêt', color: '#f43f5e', amount: 1000, remainingStart: 2000, rate: 3, monthlyPayment: 100 })).toThrow()
    expect(() => repo.createSaving({ name: '', color: '#10b981', initialBalance: 0, monthly: null })).toThrow()
    expect(() => repo.createGoal({ name: 'Voyage', target: 0, deadline: null, savingId: null, saved: 0 })).toThrow()
  })

  it('la réinitialisation recrée catégories et compte par défaut', () => {
    loadDemoData(repo)
    repo.resetData()
    expect(repo.listTransactions()).toHaveLength(0)
    expect(repo.listSavings()).toHaveLength(0)
    expect(repo.listDebts()).toHaveLength(0)
    expect(repo.listAccounts().map((a) => a.name)).toEqual(['Compte courant'])
    expect(repo.getSettings().plannedIncome).toBeNull()
  })

  it('charge des données de démo cohérentes', () => {
    loadDemoData(repo)
    expect(repo.listRecurring()).toHaveLength(10)
    expect(repo.listAccounts()).toHaveLength(4)
    expect(repo.listSavings()).toHaveLength(2)
    expect(repo.listGoals()).toHaveLength(3)
    expect(repo.listDebts()).toHaveLength(2)
    expect(repo.listTransactions().length).toBeGreaterThan(150)
    expect(repo.listCategories().filter((c) => c.budget !== null)).toHaveLength(6)
  })
})
