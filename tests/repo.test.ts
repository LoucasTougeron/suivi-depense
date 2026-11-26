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
    expect(repo.getSettings()).toEqual({ currency: 'EUR', theme: 'system' })
    expect(repo.setSettings({ theme: 'dark' })).toEqual({ currency: 'EUR', theme: 'dark' })
  })

  it('charge des données de démo cohérentes', () => {
    loadDemoData(repo)
    expect(repo.listRecurring()).toHaveLength(6)
    expect(repo.listTransactions().length).toBeGreaterThan(150)
    expect(repo.listCategories().filter((c) => c.budget !== null)).toHaveLength(6)
  })
})
