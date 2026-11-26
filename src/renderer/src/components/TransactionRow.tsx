import { Pencil, Repeat, Trash2 } from 'lucide-react'
import type { Transaction } from '@shared/types'
import { formatDate } from '@/lib/format'
import { CategoryIcon, INCOME_STYLE, UNCATEGORIZED } from '@/lib/icons'
import { useApp } from '@/lib/store'
import { IconButton, cx } from './ui'

export function TransactionRow({ tx, showDate = true, actions = true }: { tx: Transaction; showDate?: boolean; actions?: boolean }) {
  const { categoryById, money, openForm, deleteTransaction } = useApp()
  const category = tx.categoryId !== null ? categoryById.get(tx.categoryId) : undefined
  const style = category ?? (tx.type === 'income' ? INCOME_STYLE : UNCATEGORIZED)
  const title = tx.note || style.name

  return (
    <div
      className="group flex items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-2/70"
      onDoubleClick={() => actions && openForm({ mode: 'edit', transaction: tx })}
    >
      <CategoryIcon category={style} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium" data-selectable>
            {title}
          </span>
          {tx.recurringId !== null && <Repeat size={12} className="shrink-0 text-faint" aria-label="Récurrente" />}
        </div>
        <div className="truncate text-xs text-muted">
          {tx.note ? style.name : tx.type === 'income' ? 'Revenu' : 'Dépense'}
          {showDate && <> · {formatDate(tx.date)}</>}
        </div>
      </div>
      {actions && (
        <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <IconButton label="Modifier" onClick={() => openForm({ mode: 'edit', transaction: tx })}>
            <Pencil size={14} />
          </IconButton>
          <IconButton label="Supprimer" className="hover:text-rose-500" onClick={() => void deleteTransaction(tx)}>
            <Trash2 size={14} />
          </IconButton>
        </div>
      )}
      <span className={cx('num w-28 shrink-0 text-right text-sm font-semibold', tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink')}>
        {tx.type === 'income' ? '+' : '−'}
        {money(tx.amount)}
      </span>
    </div>
  )
}
