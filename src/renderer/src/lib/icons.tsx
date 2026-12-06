import {
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Car,
  Clapperboard,
  Coffee,
  CreditCard,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tag,
  Train,
  Users,
  UtensilsCrossed,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon
} from 'lucide-react'
import type { Account, AccountKind, Category, Debt, Saving, Transaction } from '@shared/types'

export const ICONS: Record<string, LucideIcon> = {
  house: House,
  'shopping-cart': ShoppingCart,
  car: Car,
  utensils: UtensilsCrossed,
  gamepad: Gamepad2,
  'heart-pulse': HeartPulse,
  repeat: Repeat,
  'shopping-bag': ShoppingBag,
  plane: Plane,
  tag: Tag,
  coffee: Coffee,
  gift: Gift,
  'graduation-cap': GraduationCap,
  'paw-print': PawPrint,
  baby: Baby,
  dumbbell: Dumbbell,
  smartphone: Smartphone,
  zap: Zap,
  fuel: Fuel,
  shirt: Shirt,
  book: BookOpen,
  music: Music,
  briefcase: Briefcase,
  'piggy-bank': PiggyBank,
  wrench: Wrench,
  train: Train,
  clapperboard: Clapperboard,
  wifi: Wifi,
  landmark: Landmark,
  'credit-card': CreditCard,
  banknote: Banknote,
  users: Users,
  wallet: Wallet
}

export const UNCATEGORIZED = { name: 'Sans catégorie', color: '#94a3b8', icon: 'tag' }
export const INCOME_STYLE = { name: 'Revenu', color: '#10b981', icon: 'piggy-bank' }
export const SAVING_COLOR = '#0ea5e9'
export const DEBT_COLOR = '#f43f5e'

const ACCOUNT_ICONS: Record<AccountKind, string> = { checking: 'landmark', card: 'credit-card', cash: 'banknote', joint: 'users', other: 'wallet' }

export const accountStyle = (a: Pick<Account, 'kind' | 'color'>): { color: string; icon: string } => ({ color: a.color, icon: ACCOUNT_ICONS[a.kind] ?? 'wallet' })
export const savingStyle = (s: Pick<Saving, 'color'> | undefined): { color: string; icon: string } => ({ color: s?.color ?? SAVING_COLOR, icon: 'piggy-bank' })
export const debtStyle = (d: Pick<Debt, 'color'> | undefined): { color: string; icon: string } => ({ color: d?.color ?? DEBT_COLOR, icon: 'landmark' })

/** Icône, libellé et sous-titre d'un mouvement selon sa nature (dépense, revenu, épargne, crédit). */
export function describeMovement(
  t: Pick<Transaction, 'type' | 'categoryId' | 'savingId' | 'debtId'>,
  lookup: { categoryById: Map<number, Category>; savingById: Map<number, Saving>; debtById: Map<number, Debt> }
): { style: { color: string; icon: string }; name: string; kind: string } {
  if (t.savingId !== null) {
    const s = lookup.savingById.get(t.savingId)
    return { style: savingStyle(s), name: s?.name ?? 'Épargne', kind: t.type === 'expense' ? 'Versement d’épargne' : 'Retrait d’épargne' }
  }
  if (t.debtId !== null) {
    const d = lookup.debtById.get(t.debtId)
    return { style: debtStyle(d), name: d?.name ?? 'Crédit', kind: 'Remboursement' }
  }
  const c = t.categoryId !== null ? lookup.categoryById.get(t.categoryId) : undefined
  const style = c ?? (t.type === 'income' ? INCOME_STYLE : UNCATEGORIZED)
  return { style, name: style.name, kind: t.type === 'income' ? 'Revenu' : 'Dépense' }
}

interface CategoryIconProps {
  category: Pick<Category, 'color' | 'icon'> | null | undefined
  size?: 'sm' | 'md' | 'lg'
}

const SIZES = { sm: ['h-7 w-7 rounded-lg', 14], md: ['h-9 w-9 rounded-xl', 17], lg: ['h-11 w-11 rounded-2xl', 20] } as const

/** Pastille colorée avec icône (fond teinté à 14 %, icône pleine couleur). */
export function CategoryIcon({ category, size = 'md' }: CategoryIconProps) {
  const c = category ?? UNCATEGORIZED
  const Icon = ICONS[c.icon] ?? Tag
  const [cls, px] = SIZES[size]
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${cls}`} style={{ backgroundColor: `${c.color}24`, color: c.color }}>
      <Icon size={px} strokeWidth={2.2} />
    </span>
  )
}
