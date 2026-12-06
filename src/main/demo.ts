import { addMonths, currentMonth, daysInMonth, todayISO } from '@shared/dates'
import { occurrenceDate } from '@shared/recurrence'
import type { Repository } from './repo'

/** Générateur pseudo-aléatoire déterministe pour des données de démo stables. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const RESTAURANTS = ['Pizzeria Napoli', 'Sushi Shop', 'Boulangerie', 'Brasserie du coin', 'Burger', 'Café', 'Libanais']
const COURSES = ['Carrefour', 'Monoprix', 'Lidl', 'Marché', 'Biocoop', 'Picard']
const TRANSPORT = ['Navigo', 'Essence', 'Uber', 'Péage', 'SNCF', 'Vélib']
const LOISIRS = ['Cinéma', 'Concert', 'Livres', 'Escape game', 'Musée', 'Jeu vidéo']
const SHOPPING = ['Zara', 'Fnac', 'Amazon', 'Decathlon', 'Ikea']
const SANTE = ['Pharmacie', 'Médecin', 'Dentiste', 'Opticien']

/** Remplace les données par ~12 mois d'exemple réalistes : comptes, récurrences, budgets, épargnes, objectifs et crédit. */
export function loadDemoData(repo: Repository): void {
  const rand = mulberry32(42)
  const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)]
  const between = (min: number, max: number): number => Math.round((min + rand() * (max - min)) * 100)

  repo.transaction(() => {
    repo.resetData()
    const cats = new Map(repo.listCategories().map((c) => [c.name, c]))
    const id = (name: string): number | null => cats.get(name)?.id ?? null

    const budgets: Record<string, number> = {
      Courses: 400_00,
      Restaurants: 180_00,
      Transport: 120_00,
      Loisirs: 120_00,
      Shopping: 150_00,
      Abonnements: 60_00
    }
    for (const [name, budget] of Object.entries(budgets)) {
      const c = cats.get(name)
      if (c) repo.updateCategory(c.id, { name: c.name, color: c.color, icon: c.icon, budget })
    }

    const now = currentMonth()
    const start = addMonths(now, -11)

    const main = repo.listAccounts()[0].id
    const card = repo.createAccount({ name: 'Carte bancaire', kind: 'card', color: '#8b5cf6' }).id
    const cash = repo.createAccount({ name: 'Espèces', kind: 'cash', color: '#10b981' }).id
    const joint = repo.createAccount({ name: 'Compte joint', kind: 'joint', color: '#f97316' }).id

    const livret = repo.createSaving({ name: 'Livret A', color: '#10b981', initialBalance: 3200_00, monthly: 200_00 })
    const holidays = repo.createSaving({ name: 'Cagnotte vacances', color: '#0ea5e9', initialBalance: 350_00, monthly: 100_00 })
    repo.createGoal({ name: 'Fonds d’urgence', target: 8000_00, deadline: addMonths(now, 14), savingId: livret.id, saved: 0 })
    repo.createGoal({ name: 'Voyage au Japon', target: 3000_00, deadline: addMonths(now, 7), savingId: holidays.id, saved: 0 })
    repo.createGoal({ name: 'Nouveau vélo', target: 900_00, deadline: null, savingId: null, saved: 420_00 })
    const car = repo.createDebt({ name: 'Prêt auto', color: '#f43f5e', amount: 14000_00, remainingStart: 10800_00, rate: 3.9, monthlyPayment: 258_00 })
    const student = repo.createDebt({ name: 'Prêt étudiant', color: '#f59e0b', amount: 6000_00, remainingStart: 2400_00, rate: 1.2, monthlyPayment: 110_00 })
    repo.setSettings({ plannedIncome: 3150_00 })

    const recurring = [
      { type: 'income' as const, amount: 3150_00, categoryId: null, note: 'Salaire', dayOfMonth: 28, accountId: main },
      { type: 'expense' as const, amount: 950_00, categoryId: id('Logement'), note: 'Loyer', dayOfMonth: 5, accountId: joint },
      { type: 'expense' as const, amount: 13_49, categoryId: id('Abonnements'), note: 'Netflix', dayOfMonth: 12, accountId: card },
      { type: 'expense' as const, amount: 10_99, categoryId: id('Abonnements'), note: 'Spotify', dayOfMonth: 3, accountId: card },
      { type: 'expense' as const, amount: 29_99, categoryId: id('Abonnements'), note: 'Box internet', dayOfMonth: 8, accountId: joint },
      { type: 'expense' as const, amount: 35_00, categoryId: id('Loisirs'), note: 'Salle de sport', dayOfMonth: 1, accountId: main },
      { type: 'expense' as const, amount: 200_00, categoryId: null, note: 'Virement Livret A', dayOfMonth: 2, accountId: main, savingId: livret.id },
      { type: 'expense' as const, amount: 100_00, categoryId: null, note: 'Cagnotte vacances', dayOfMonth: 2, accountId: main, savingId: holidays.id },
      { type: 'expense' as const, amount: 258_00, categoryId: null, note: 'Mensualité prêt auto', dayOfMonth: 10, accountId: main, debtId: car.id },
      { type: 'expense' as const, amount: 110_00, categoryId: null, note: 'Mensualité prêt étudiant', dayOfMonth: 10, accountId: main, debtId: student.id }
    ]
    for (const r of recurring) repo.createRecurring({ ...r, startMonth: start, active: true })
    const today = todayISO()
    repo.generateRecurring(today)
    for (let i = 0; i < 12; i++) {
      const month = addMonths(start, i)
      const days = daysInMonth(month)
      const add = (category: string, min: number, max: number, notes: string[]): void => {
        const date = occurrenceDate(month, 1 + Math.floor(rand() * days))
        if (date > today) return
        // Les petits montants partent plutôt en espèces, le reste à la carte.
        const amount = between(min, max)
        const accountId = amount < 20_00 && rand() < 0.5 ? cash : category === 'Logement' ? joint : card
        repo.createTransaction({ type: 'expense', amount, categoryId: id(category), date, note: pick(notes), accountId })
      }
      const n = (min: number, max: number): number => min + Math.floor(rand() * (max - min + 1))

      for (let k = n(7, 10); k > 0; k--) add('Courses', 18, 85, COURSES)
      for (let k = n(3, 7); k > 0; k--) add('Restaurants', 12, 55, RESTAURANTS)
      for (let k = n(3, 5); k > 0; k--) add('Transport', 8, 45, TRANSPORT)
      for (let k = n(1, 4); k > 0; k--) add('Loisirs', 10, 60, LOISIRS)
      for (let k = n(0, 3); k > 0; k--) add('Shopping', 20, 120, SHOPPING)
      if (rand() < 0.5) add('Santé', 15, 80, SANTE)
      add('Logement', 40, 75, ['Électricité'])
      if (i === 6 || i === 10) add('Voyages', 250, 600, ['Week-end à Lisbonne', 'Billets de train', 'Airbnb'])
      if (rand() < 0.3) add('Autre', 10, 50, ['Cadeau', 'Pressing', 'Divers'])
      if (rand() < 0.25) {
        const date = occurrenceDate(month, n(10, 20))
        if (date <= today)
          repo.createTransaction({ type: 'income', amount: between(50, 300), categoryId: null, date, note: 'Remboursement', accountId: main })
      }
    }
  })
}
