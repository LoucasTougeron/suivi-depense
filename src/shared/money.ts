import type { Cents } from './types'

/**
 * Convertit une saisie utilisateur en centimes.
 * Accepte « 1 234,56 », « 1234.56 », « 12,5 € », « -42 ». Retourne null si invalide.
 */
export function parseAmount(input: string): Cents | null {
  let s = input
    .trim()
    .replace(/[\s  ]/g, '')
    .replace(/[€$£]|EUR|USD|GBP|CHF/gi, '')
  if (!s) return null
  const negative = s.startsWith('-') || (s.startsWith('(') && s.endsWith(')'))
  s = s.replace(/^[-+(]|\)$/g, '')

  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    // Le dernier séparateur est le séparateur décimal, l'autre est celui des milliers.
    const decimal = lastComma > lastDot ? ',' : '.'
    const thousands = decimal === ',' ? '.' : ','
    s = s.split(thousands).join('').replace(decimal, '.')
  } else if (lastComma >= 0) {
    s = s.replace(/,/g, (_m, offset: number) => (offset === lastComma ? '.' : ''))
  } else if ((s.match(/\./g) ?? []).length > 1) {
    // « 1.234.567 » : points de milliers uniquement
    s = s.replace(/\./g, '')
  }

  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const value = Math.round(Number(s) * 100)
  if (!Number.isFinite(value)) return null
  return negative ? -value : value
}

/** Valeur éditable pour un champ de saisie (« 12,50 »). */
export function centsToInput(cents: Cents): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}

const formatters = new Map<string, Intl.NumberFormat>()

export function formatMoney(cents: Cents, currency = 'EUR', options: { signed?: boolean; compact?: boolean } = {}): string {
  const key = `${currency}|${options.signed}|${options.compact}`
  let f = formatters.get(key)
  if (!f) {
    f = new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
      signDisplay: options.signed ? 'exceptZero' : 'auto',
      ...(options.compact
        ? { notation: 'compact', maximumFractionDigits: 1 }
        : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    })
    formatters.set(key, f)
  }
  // Intl utilise des espaces fines insécables : on les garde, elles s'affichent bien.
  return f.format(cents / 100)
}

export function formatPercent(value: number, signed = true): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    maximumFractionDigits: Math.abs(value) < 10 ? 1 : 0,
    signDisplay: signed ? 'exceptZero' : 'auto'
  }).format(value / 100)
}
