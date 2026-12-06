import type { AccountInput, AccountKind, CategoryInput } from './types'

/** Palette harmonieuse (teintes ~500, saturation proche) pour les catégories. */
export const CATEGORY_COLORS = [
  '#8b5cf6', // violet
  '#10b981', // émeraude
  '#0ea5e9', // ciel
  '#f97316', // orange
  '#d946ef', // fuchsia
  '#f43f5e', // rose
  '#14b8a6', // sarcelle
  '#ca8a04', // jaune
  '#3b82f6', // bleu
  '#64748b', // ardoise
  '#84cc16', // citron vert
  '#06b6d4', // cyan
  '#a855f7', // pourpre
  '#f59e0b', // ambre
  '#ec4899', // rose vif
  '#22c55e' // vert
]

export const CATEGORY_ICONS = [
  'house',
  'shopping-cart',
  'car',
  'utensils',
  'gamepad',
  'heart-pulse',
  'repeat',
  'shopping-bag',
  'plane',
  'tag',
  'coffee',
  'gift',
  'graduation-cap',
  'paw-print',
  'baby',
  'dumbbell',
  'smartphone',
  'zap',
  'fuel',
  'shirt',
  'book',
  'music',
  'briefcase',
  'piggy-bank',
  'wrench',
  'train',
  'clapperboard',
  'wifi'
] as const

export const DEFAULT_CATEGORIES: CategoryInput[] = [
  { name: 'Logement', color: '#8b5cf6', icon: 'house', budget: null },
  { name: 'Courses', color: '#10b981', icon: 'shopping-cart', budget: null },
  { name: 'Transport', color: '#0ea5e9', icon: 'car', budget: null },
  { name: 'Restaurants', color: '#f97316', icon: 'utensils', budget: null },
  { name: 'Loisirs', color: '#d946ef', icon: 'gamepad', budget: null },
  { name: 'Santé', color: '#f43f5e', icon: 'heart-pulse', budget: null },
  { name: 'Abonnements', color: '#14b8a6', icon: 'repeat', budget: null },
  { name: 'Shopping', color: '#ca8a04', icon: 'shopping-bag', budget: null },
  { name: 'Voyages', color: '#3b82f6', icon: 'plane', budget: null },
  { name: 'Autre', color: '#64748b', icon: 'tag', budget: null }
]

export const CURRENCIES = [
  { code: 'EUR', label: 'Euro (€)' },
  { code: 'USD', label: 'Dollar américain ($)' },
  { code: 'GBP', label: 'Livre sterling (£)' },
  { code: 'CHF', label: 'Franc suisse (CHF)' },
  { code: 'CAD', label: 'Dollar canadien ($ CA)' },
  { code: 'XOF', label: 'Franc CFA (F CFA)' },
  { code: 'MAD', label: 'Dirham marocain (MAD)' },
  { code: 'JPY', label: 'Yen (¥)' }
]

export function pickColor(used: string[]): string {
  return CATEGORY_COLORS.find((c) => !used.includes(c)) ?? CATEGORY_COLORS[used.length % CATEGORY_COLORS.length]
}

export const ACCOUNT_KINDS: { value: AccountKind; label: string }[] = [
  { value: 'checking', label: 'Compte courant' },
  { value: 'card', label: 'Carte' },
  { value: 'cash', label: 'Espèces' },
  { value: 'joint', label: 'Compte joint' },
  { value: 'other', label: 'Autre' }
]

export const DEFAULT_ACCOUNT: AccountInput = { name: 'Compte courant', kind: 'checking', color: '#3b82f6' }
