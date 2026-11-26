import {
  Baby,
  BookOpen,
  Briefcase,
  Car,
  Clapperboard,
  Coffee,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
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
  UtensilsCrossed,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon
} from 'lucide-react'
import type { Category } from '@shared/types'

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
  wifi: Wifi
}

export const UNCATEGORIZED = { name: 'Sans catégorie', color: '#94a3b8', icon: 'tag' }
export const INCOME_STYLE = { name: 'Revenu', color: '#10b981', icon: 'piggy-bank' }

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
