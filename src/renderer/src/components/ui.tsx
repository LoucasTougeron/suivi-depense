import { X } from 'lucide-react'
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import type { BudgetLevel } from '@shared/calc'
import { useMounted } from '@/lib/hooks'

const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ')
export { cx }

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-500 active:bg-indigo-700 shadow-sm shadow-indigo-600/25',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2 shadow-soft',
  ghost: 'text-muted hover:text-ink hover:bg-surface-2',
  danger: 'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700'
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
  icon?: ReactNode
}

export function Button({ variant = 'secondary', size = 'md', icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm',
        VARIANTS[variant],
        className
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx('rounded-2xl border border-line bg-surface shadow-soft', className)}>{children}</section>
}

export function CardHeader({ title, subtitle, right }: { title: string; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 pt-5">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs text-rose-500">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-faint">{hint}</span>
      ) : null}
    </label>
  )
}

const inputBase =
  'rounded-xl border bg-surface px-3.5 text-sm text-ink placeholder:text-faint transition-[border-color,box-shadow] outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15'

export function Input({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={cx(inputBase, 'h-10', !className?.includes('w-') && 'w-full', invalid ? 'border-rose-400' : 'border-line', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputBase, !className?.includes('w-') && 'w-full', 'h-10 cursor-pointer appearance-none border-line bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', className)} style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")` }} {...rest}>
      {children}
    </select>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
}) {
  return (
    <div className={cx('inline-flex rounded-xl bg-surface-2 p-1', className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 whitespace-nowrap text-[13px] font-medium transition-all',
            value === o.value ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-6 w-10 rounded-full transition-colors', checked ? 'bg-indigo-600' : 'bg-line')}
    >
      <span className={cx('absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-4')} />
    </button>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-md'
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  width?: string
}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-6 pt-[12vh]">
      <div className="fixed inset-0 animate-fade bg-black/30 backdrop-blur-[2px] dark:bg-black/50" onMouseDown={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} className={cx('relative w-full animate-pop rounded-2xl border border-line bg-surface shadow-pop', width)}>
        <div className="flex items-center justify-between px-6 pt-5 pb-1">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <IconButton label="Fermer" onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <div className="px-6 pt-3 pb-6">{children}</div>
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmer',
  danger,
  onConfirm,
  onClose
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} width="max-w-sm">
      <div className="text-sm leading-relaxed text-muted">{message}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Annuler</Button>
        <Button
          autoFocus
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

const LEVEL_COLORS: Record<BudgetLevel, string> = {
  ok: 'bg-indigo-500',
  warning: 'bg-amber-500',
  over: 'bg-rose-500'
}

/** Barre qui se remplit à l'affichage. Vert/indigo → orange à 80 % → rouge au-delà de 100 %. */
export function ProgressBar({ ratio, level, color, className }: { ratio: number; level?: BudgetLevel; color?: string; className?: string }) {
  const mounted = useMounted()
  const width = Math.min(100, Math.max(0, (Number.isFinite(ratio) ? ratio : 1) * 100))
  const useCustom = color && level === 'ok'
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-surface-2', className)}>
      <div
        className={cx('h-full rounded-full transition-[width,background-color] duration-700 ease-out', !useCustom && LEVEL_COLORS[level ?? 'ok'])}
        style={{ width: mounted ? `${width}%` : 0, ...(useCustom ? { backgroundColor: color } : {}) }}
      />
    </div>
  )
}

export function EmptyState({
  illustration,
  title,
  message,
  action
}: {
  illustration: ReactNode
  title: string
  message: string
  action?: ReactNode
}) {
  return (
    <div className="flex animate-page flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-5 text-indigo-500">{illustration}</div>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Pastilles de couleur à choisir (palette des catégories). */
export function ColorPicker({ value, onChange, colors }: { value: string; onChange: (c: string) => void; colors: string[] }) {
  return (
    <div>
      <span className="mb-2 block text-[13px] font-medium text-muted">Couleur</span>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Couleur ${c}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={cx('h-7 w-7 rounded-full transition-transform hover:scale-110', value === c && 'ring-2 ring-offset-2 ring-offset-[var(--surface)]')}
            style={{ backgroundColor: c, ['--tw-ring-color' as string]: c }}
          />
        ))}
      </div>
    </div>
  )
}

/** Tuile chiffrée : libellé, valeur, précision facultative. */
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <Card className="px-6 py-5">
      <div className="text-[13px] font-medium text-muted">{label}</div>
      <div
        className={cx(
          'num mt-1.5 text-2xl font-semibold tracking-tight',
          tone === 'good' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'bad' && 'text-rose-500'
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </Card>
  )
}

export function Spinner() {
  return <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
}
