import { isValidISODate } from './dates'
import { parseAmount } from './money'
import type { Category, Cents, ISODate, Transaction, TransactionType } from './types'

/** Découpe un texte CSV en lignes/cellules (gère guillemets, guillemets doublés, retours à la ligne). */
export function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  const src = text.replace(/^﻿/, '')

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else inQuotes = false
      } else cell += ch
    } else if (ch === '"') inQuotes = true
    else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export function detectDelimiter(text: string): string {
  const firstLine = text.replace(/^﻿/, '').split(/\r?\n/)[0] ?? ''
  const candidates = [';', ',', '\t', '|']
  let best = ';'
  let bestCount = -1
  for (const c of candidates) {
    const count = firstLine.split(c).length - 1
    if (count > bestCount) {
      best = c
      bestCount = count
    }
  }
  return best
}

const normalize = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z]/g, '')

const HEADER_ALIASES: Record<string, string[]> = {
  date: ['date', 'dateoperation', 'datedoperation', 'dateop', 'datevaleur', 'transactiondate', 'jour'],
  amount: ['montant', 'amount', 'valeur', 'somme', 'montanteur', 'montanteuros'],
  debit: ['debit', 'depense', 'sortie', 'retrait'],
  credit: ['credit', 'revenu', 'entree', 'depot'],
  type: ['type', 'sens', 'nature'],
  category: ['categorie', 'category', 'cat'],
  account: ['compte', 'account', 'moyendepaiement', 'moyen'],
  link: ['lien'],
  note: ['note', 'libelle', 'description', 'label', 'memo', 'commentaire', 'intitule', 'libelleoperation', 'detail']
}

export function mapHeaders(headers: string[]): Partial<Record<keyof typeof HEADER_ALIASES, number>> {
  const map: Partial<Record<string, number>> = {}
  headers.forEach((h, i) => {
    const n = normalize(h)
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (map[field] === undefined && aliases.includes(n)) map[field] = i
    }
  })
  return map
}

/** Convertit « 25/12/2026 », « 25-12-26 », « 2026-12-25 », « 2026/12/25 » en ISO. */
export function parseDate(input: string): ISODate | null {
  const s = input.trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  let iso: string | null = null
  if (m) iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  else {
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/)
    if (m) {
      const year = m[3].length === 2 ? `20${m[3]}` : m[3]
      iso = `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
    }
  }
  return iso && isValidISODate(iso) ? iso : null
}

function parseType(input: string): TransactionType | null {
  const n = normalize(input)
  if (['depense', 'expense', 'debit', 'sortie', 'd'].includes(n)) return 'expense'
  if (['revenu', 'income', 'credit', 'entree', 'c'].includes(n)) return 'income'
  return null
}

export interface ParsedRow {
  type: TransactionType
  amount: Cents
  date: ISODate
  categoryName: string
  note: string
  accountName: string
  /** Épargne ou crédit auquel le mouvement était rattaché à l'export. */
  link: { kind: 'saving' | 'debt'; name: string } | null
}

const LINK_PREFIX = { saving: 'epargne:', debt: 'credit:' } as const

function parseLink(input: string): ParsedRow['link'] {
  for (const kind of ['saving', 'debt'] as const) {
    if (input.toLowerCase().startsWith(LINK_PREFIX[kind])) {
      const name = input.slice(LINK_PREFIX[kind].length).trim()
      return name ? { kind, name } : null
    }
  }
  return null
}

interface Named {
  id: number
  name: string
}

export interface CsvParseResult {
  rows: ParsedRow[]
  errors: string[]
}

/**
 * Lit un CSV exporté par l'appli ou un relevé bancaire.
 * Sans colonne « type », un montant négatif est une dépense et un montant positif un revenu.
 */
export function parseTransactionsCsv(text: string): CsvParseResult {
  const delimiter = detectDelimiter(text)
  const table = parseCsv(text, delimiter)
  if (table.length === 0) return { rows: [], errors: ['Le fichier est vide.'] }

  const cols = mapHeaders(table[0])
  const hasAmount = cols.amount !== undefined || cols.debit !== undefined || cols.credit !== undefined
  if (cols.date === undefined || !hasAmount) {
    return {
      rows: [],
      errors: ['Colonnes « date » et « montant » introuvables. En-têtes attendus : date, montant, catégorie, note, type.']
    }
  }

  const rows: ParsedRow[] = []
  const errors: string[] = []
  const get = (r: string[], i: number | undefined): string => (i === undefined ? '' : (r[i] ?? '').trim())

  table.slice(1).forEach((r, idx) => {
    const line = idx + 2
    const date = parseDate(get(r, cols.date))
    if (!date) {
      errors.push(`Ligne ${line} : date invalide « ${get(r, cols.date)} »`)
      return
    }

    let signed: number | null = null
    if (cols.amount !== undefined && get(r, cols.amount)) signed = parseAmount(get(r, cols.amount))
    else {
      const debit = get(r, cols.debit) ? parseAmount(get(r, cols.debit)) : null
      const credit = get(r, cols.credit) ? parseAmount(get(r, cols.credit)) : null
      if (debit) signed = -Math.abs(debit)
      else if (credit) signed = Math.abs(credit)
    }
    if (signed === null || signed === 0) {
      errors.push(`Ligne ${line} : montant invalide`)
      return
    }

    const explicitType = cols.type !== undefined ? parseType(get(r, cols.type)) : null
    const type: TransactionType = explicitType ?? (signed < 0 ? 'expense' : 'income')

    rows.push({
      type,
      amount: Math.abs(signed),
      date,
      categoryName: get(r, cols.category),
      note: get(r, cols.note).slice(0, 500),
      accountName: get(r, cols.account),
      link: parseLink(get(r, cols.link))
    })
  })

  return { rows, errors }
}

function escapeCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || value.includes('"') || /[\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

/** Export compatible Excel FR : séparateur « ; », virgule décimale, BOM UTF-8. */
export function transactionsToCsv(
  transactions: Transaction[],
  categories: Category[],
  related: { accounts?: Named[]; savings?: Named[]; debts?: Named[] } = {}
): string {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const index = (list: Named[] = []): Map<number, string> => new Map(list.map((x) => [x.id, x.name]))
  const accounts = index(related.accounts)
  const savings = index(related.savings)
  const debts = index(related.debts)
  const link = (t: Transaction): string => {
    if (t.savingId != null && savings.has(t.savingId)) return LINK_PREFIX.saving + savings.get(t.savingId)
    if (t.debtId != null && debts.has(t.debtId)) return LINK_PREFIX.debt + debts.get(t.debtId)
    return ''
  }
  const d = ';'
  const lines = [['date', 'type', 'montant', 'categorie', 'note', 'compte', 'lien'].join(d)]
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  for (const t of sorted) {
    lines.push(
      [
        t.date,
        t.type === 'expense' ? 'depense' : 'revenu',
        (t.amount / 100).toFixed(2).replace('.', ','),
        escapeCell(t.categoryId !== null ? (names.get(t.categoryId) ?? '') : '', d),
        escapeCell(t.note, d),
        escapeCell(t.accountId != null ? (accounts.get(t.accountId) ?? '') : '', d),
        escapeCell(link(t), d)
      ].join(d)
    )
  }
  return '﻿' + lines.join('\r\n') + '\r\n'
}
