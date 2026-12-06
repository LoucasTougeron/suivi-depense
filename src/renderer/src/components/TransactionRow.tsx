import { Pencil, Repeat, Trash2 } from 'lucide-react'
import type { Transaction } from '@shared/types'
import { formatDate } from '@/lib/format'
import { CategoryIcon, describeMovement } from '@/lib/icons'
import { useApp } from '@/lib/store'
import { IconButton, cx } from './ui'

export function TransactionRow({ tx, showDate = true, actions = true }: { tx: Transaction; showDate?: boolean; actions?: boolean }) {
  const { categoryById, savingById, debtById, accountById, accounts, money, openForm, deleteTransaction } = useApp()
  const { style, name, kind } = describeMovement(tx, { categoryById, savingById, debtById })
  const title = tx.note || name
  // Le compte n'est affiché que s'il y a un choix à distinguer.
  const account = accounts.length > 1 && tx.accountId !== null ? accountById.get(tx.accountId) : undefined
  const linked = tx.savingId !== null || tx.debtId !== null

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
          {tx.note ? (linked ? `${kind} · ${name}` : name) : kind}
          {account && <> · {account.name}</>}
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
      <span className={cx('num w-28 shrink-0 text-right text-sm font-semibold', tx.type === 'income' && !linked ? 'text-emerald-600 dark:text-emerald-400' : linked ? 'text-muted' : 'text-ink')}>
        {tx.type === 'income' ? '+' : '−'}
        {money(tx.amount)}
      </span>
    </div>
  )
}
