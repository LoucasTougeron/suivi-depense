import { describe, expect, it } from 'vitest'
import { parseCsv, parseDate, parseTransactionsCsv, transactionsToCsv } from '@shared/csv'
import { formatMoney, parseAmount } from '@shared/money'
import { validateTransaction } from '@shared/validation'
import type { Category, Transaction } from '@shared/types'

describe('parseAmount', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12.50', 1250],
    ['1 234,56', 123456],
    ['1 234,56 €', 123456],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['-42,10', -4210],
    ['0,1', 10]
  ])('« %s » → %i centimes', (input, cents) => {
    expect(parseAmount(input)).toBe(cents)
  })
  it.each(['', 'abc', '12,3,4a', '--5'])('rejette « %s »', (input) => {
    expect(parseAmount(input)).toBeNull()
  })
})

describe('formatMoney', () => {
  it('formate à la française', () => {
    // Intl utilise des espaces insécables (fines) : on normalise pour le test.
    expect(formatMoney(123456).replace(/[  ]/g, ' ')).toBe('1 234,56 €')
    expect(formatMoney(-500).replace(/[  ]/g, ' ')).toBe('-5,00 €')
  })
})

describe('validation', () => {
  const base = { type: 'expense' as const, amount: 100, categoryId: 1, date: '2026-11-26', note: '' }
  it('accepte une saisie correcte', () => {
    expect(validateTransaction(base)).toEqual({})
  })
  it('refuse un montant nul ou négatif', () => {
    expect(validateTransaction({ ...base, amount: 0 }).amount).toBeDefined()
    expect(validateTransaction({ ...base, amount: -5 }).amount).toBeDefined()
  })
  it('refuse une date invalide', () => {
    expect(validateTransaction({ ...base, date: '2026-02-31' }).date).toBeDefined()
  })
})

describe('CSV', () => {
  it('parse les guillemets et séparateurs dans les cellules', () => {
    expect(parseCsv('a;"b;c";"d ""e"""\r\n1;2;3', ';')).toEqual([
      ['a', 'b;c', 'd "e"'],
      ['1', '2', '3']
    ])
  })

  it('lit les dates françaises et ISO', () => {
    expect(parseDate('25/12/2026')).toBe('2026-12-25')
    expect(parseDate('5-1-26')).toBe('2026-01-05')
    expect(parseDate('2026-12-25')).toBe('2026-12-25')
    expect(parseDate('31/02/2026')).toBeNull()
  })

  it('importe un relevé bancaire : montants signés, libellé, encodage BOM', () => {
    const csv = '﻿Date opération;Libellé;Montant\n02/11/2026;CB Carrefour;-45,20\n28/11/2026;VIR Salaire;2 850,00\n03/11/2026;??;abc\n'
    const r = parseTransactionsCsv(csv)
    expect(r.rows).toEqual([
      { type: 'expense', amount: 4520, date: '2026-11-02', categoryName: '', note: 'CB Carrefour' },
      { type: 'income', amount: 285000, date: '2026-11-28', categoryName: '', note: 'VIR Salaire' }
    ])
    expect(r.errors).toHaveLength(1)
  })

  it('importe un relevé à colonnes Débit / Crédit séparées', () => {
    const csv = 'Date,Description,Debit,Credit\n2026-11-02,Loyer,950.00,\n2026-11-03,Remboursement,,20.00\n'
    const r = parseTransactionsCsv(csv)
    expect(r.rows.map((x) => [x.type, x.amount])).toEqual([
      ['expense', 95000],
      ['income', 2000]
    ])
  })

  it('signale des en-têtes manquants', () => {
    expect(parseTransactionsCsv('foo;bar\n1;2').errors[0]).toMatch(/introuvables/)
  })

  it('export puis réimport donne les mêmes données', () => {
    const categories: Category[] = [{ id: 1, name: 'Courses; marché', color: '#000000', icon: 'tag', budget: null, sortOrder: 0 }]
    const txs: Transaction[] = [
      { id: 1, type: 'expense', amount: 1234, categoryId: 1, date: '2026-11-02', note: 'Note "spéciale"', recurringId: null, createdAt: '' },
      { id: 2, type: 'income', amount: 200000, categoryId: null, date: '2026-11-28', note: 'Salaire', recurringId: null, createdAt: '' }
    ]
    const back = parseTransactionsCsv(transactionsToCsv(txs, categories))
    expect(back.errors).toEqual([])
    expect(back.rows).toEqual([
      { type: 'expense', amount: 1234, date: '2026-11-02', categoryName: 'Courses; marché', note: 'Note "spéciale"' },
      { type: 'income', amount: 200000, date: '2026-11-28', categoryName: '', note: 'Salaire' }
    ])
  })
})
