import { describe, expect, it } from 'vitest'
import { generateOccurrences, monthsToGenerate, nextOccurrence, occurrenceDate } from '@shared/recurrence'
import type { Recurring } from '@shared/types'

const rec = (patch: Partial<Recurring> = {}): Recurring => ({
  id: 1,
  type: 'expense',
  amount: 95000,
  categoryId: 1,
  note: 'Loyer',
  dayOfMonth: 5,
  startMonth: '2026-09',
  lastGenerated: null,
  active: true,
  accountId: null,
  savingId: null,
  debtId: null,
  ...patch
})

describe('occurrenceDate', () => {
  it('ramène le jour au dernier jour du mois', () => {
    expect(occurrenceDate('2026-02', 31)).toBe('2026-02-28')
    expect(occurrenceDate('2028-02', 31)).toBe('2028-02-29')
    expect(occurrenceDate('2026-04', 31)).toBe('2026-04-30')
    expect(occurrenceDate('2026-01', 7)).toBe('2026-01-07')
  })
})

describe('monthsToGenerate', () => {
  it('génère depuis le mois de début jusqu’au mois courant', () => {
    expect(monthsToGenerate(rec(), '2026-11')).toEqual(['2026-09', '2026-10', '2026-11'])
  })
  it('reprend après le dernier mois généré (idempotent)', () => {
    expect(monthsToGenerate(rec({ lastGenerated: '2026-10' }), '2026-11')).toEqual(['2026-11'])
    expect(monthsToGenerate(rec({ lastGenerated: '2026-11' }), '2026-11')).toEqual([])
  })
  it('ne génère rien si le début est dans le futur', () => {
    expect(monthsToGenerate(rec({ startMonth: '2027-01' }), '2026-11')).toEqual([])
  })
  it('ne génère rien si inactive', () => {
    expect(monthsToGenerate(rec({ active: false }), '2026-11')).toEqual([])
  })
  it('rattrape plusieurs mois en passant l’année', () => {
    expect(monthsToGenerate(rec({ lastGenerated: '2026-11' }), '2027-02')).toEqual(['2026-12', '2027-01', '2027-02'])
  })
})

describe('generateOccurrences', () => {
  it('produit des transactions datées correctement', () => {
    const occ = generateOccurrences(rec({ dayOfMonth: 31, startMonth: '2027-01' }), '2027-03-31')
    expect(occ.map((o) => o.transaction.date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
    expect(occ[0].transaction).toMatchObject({ type: 'expense', amount: 95000, categoryId: 1, note: 'Loyer' })
  })
})

describe('génération à la date d’échéance', () => {
  it('ne crée l’occurrence du mois courant qu’une fois sa date atteinte', () => {
    const r = rec({ dayOfMonth: 28, startMonth: '2026-10' })
    expect(generateOccurrences(r, '2026-11-26').map((o) => o.transaction.date)).toEqual(['2026-10-28'])
    expect(generateOccurrences(r, '2026-11-28').map((o) => o.transaction.date)).toEqual(['2026-10-28', '2026-11-28'])
  })
})

describe('nextOccurrence', () => {
  it('renvoie ce mois-ci si le jour n’est pas passé, sinon le mois suivant', () => {
    expect(nextOccurrence(rec({ dayOfMonth: 20 }), '2026-11-10')).toBe('2026-11-20')
    expect(nextOccurrence(rec({ dayOfMonth: 5 }), '2026-11-10')).toBe('2026-12-05')
  })
  it('tient compte d’un début futur', () => {
    expect(nextOccurrence(rec({ startMonth: '2027-02' }), '2026-11-10')).toBe('2027-02-05')
  })
})
