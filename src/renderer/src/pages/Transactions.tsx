import { Download, Plus, Search, Upload, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { flowOf } from '@shared/calc'
import { monthOf } from '@shared/dates'
import type { Transaction } from '@shared/types'
import { ListIllustration } from '@/components/Illustrations'
import { MonthSwitcher, PageHeader } from '@/components/Shell'
import { TransactionRow } from '@/components/TransactionRow'
import { Button, Card, EmptyState, Segmented, Select } from '@/components/ui'
import { formatDayHeading, formatMonth } from '@/lib/format'
import { useApp } from '@/lib/store'

type Sort = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc' | 'category'
type Kind = 'all' | 'expense' | 'income' | 'saving' | 'debt'

const normalize = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function TransactionsPage() {
  const { transactions, categories, categoryById, accounts, savings, savingById, debts, debtById, month, money, openForm, reload, toast } = useApp()
  const [account, setAccount] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')
  const [kind, setKind] = useState<Kind>('all')
  const [scope, setScope] = useState<'month' | 'all'>('month')
  const [sort, setSort] = useState<Sort>('date-desc')

  const filtered = useMemo(() => {
    const q = normalize(query.trim())
    const list = transactions.filter((t) => {
      if (scope === 'month' && monthOf(t.date) !== month) return false
      if (kind !== 'all' && flowOf(t) !== kind) return false
      if (account === 'none' && t.accountId !== null) return false
      if (account !== 'all' && account !== 'none' && t.accountId !== Number(account)) return false
      if (category === 'none' && t.categoryId !== null) return false
      if (category !== 'all' && category !== 'none' && t.categoryId !== Number(category)) return false
      if (q) {
        const catName =
          t.savingId !== null ? (savingById.get(t.savingId)?.name ?? '') : t.debtId !== null ? (debtById.get(t.debtId)?.name ?? '') : t.categoryId !== null ? (categoryById.get(t.categoryId)?.name ?? '') : ''
        const amount = (t.amount / 100).toFixed(2).replace('.', ',')
        if (!normalize(`${t.note} ${catName} ${amount}`).includes(q)) return false
      }
      return true
    })
    const catName = (t: Transaction): string => (t.categoryId !== null ? (categoryById.get(t.categoryId)?.name ?? '') : '~')
    const sorters: Record<Sort, (a: Transaction, b: Transaction) => number> = {
      'date-desc': (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
      'date-asc': (a, b) => a.date.localeCompare(b.date) || a.id - b.id,
      'amount-desc': (a, b) => b.amount - a.amount,
      'amount-asc': (a, b) => a.amount - b.amount,
      category: (a, b) => catName(a).localeCompare(catName(b), 'fr') || b.date.localeCompare(a.date)
    }
    return list.sort(sorters[sort])
  }, [transactions, scope, month, kind, category, account, query, sort, categoryById, savingById, debtById])

  const totals = useMemo(() => {
    const sums = { expense: 0, income: 0, saving: 0, debt: 0 }
    for (const t of filtered) {
      const flow = flowOf(t)
      sums[flow] += flow === 'saving' && t.type === 'income' ? -t.amount : t.amount
    }
    return { expenses: sums.expense, income: sums.income, savings: sums.saving, debts: sums.debt }
  }, [filtered])

  // Regroupement par jour quand on trie par date.
  const groups = useMemo(() => {
    if (!sort.startsWith('date')) return [{ key: 'all', label: null as string | null, items: filtered }]
    const map = new Map<string, Transaction[]>()
    for (const t of filtered) map.set(t.date, [...(map.get(t.date) ?? []), t])
    return [...map.entries()].map(([date, items]) => ({ key: date, label: formatDayHeading(date), items }))
  }, [filtered, sort])

  const filtersActive = query !== '' || category !== 'all' || kind !== 'all' || account !== 'all'

  const importCsv = async (): Promise<void> => {
    try {
      const result = await window.api.data.importCsv()
      if (!result) return
      await reload()
      const extra = result.skipped ? ` · ${result.skipped} ligne(s) ignorée(s)` : ''
      toast(`${result.imported} transaction(s) importée(s)${extra}`, { tone: result.imported ? 'success' : 'error' })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Import impossible', { tone: 'error' })
    }
  }

  const exportCsv = async (): Promise<void> => {
    const path = await window.api.data.exportCsv()
    if (path) toast('Export CSV enregistré', { tone: 'success' })
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={scope === 'month' ? formatMonth(month) : 'Tous les mois'}
        actions={
          <>
            <Button size="sm" icon={<Upload size={14} />} onClick={importCsv}>
              Importer
            </Button>
            <Button size="sm" icon={<Download size={14} />} onClick={exportCsv}>
              Exporter
            </Button>
            <Button size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => openForm({ mode: 'create', type: 'expense' })}>
              Ajouter
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une note, une catégorie, un montant…"
            className="h-10 w-full rounded-xl border border-line bg-surface pr-9 pl-10 text-sm shadow-soft outline-none placeholder:text-faint focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15"
          />
          {query && (
            <button type="button" aria-label="Effacer" onClick={() => setQuery('')} className="absolute top-1/2 right-3 -translate-y-1/2 text-faint hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-44" aria-label="Catégorie">
          <option value="all">Toutes catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">Sans catégorie</option>
        </Select>
        {accounts.length > 1 && (
          <Select value={account} onChange={(e) => setAccount(e.target.value)} className="w-44" aria-label="Compte">
            <option value="all">Tous les comptes</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
            <option value="none">Non précisé</option>
          </Select>
        )}
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="w-44" aria-label="Tri">
          <option value="date-desc">Plus récentes</option>
          <option value="date-asc">Plus anciennes</option>
          <option value="amount-desc">Montant décroissant</option>
          <option value="amount-asc">Montant croissant</option>
          <option value="category">Catégorie</option>
        </Select>
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Segmented<Kind>
            value={kind}
            onChange={setKind}
            options={[
              { value: 'all', label: 'Tout' },
              { value: 'expense', label: 'Dépenses' },
              { value: 'income', label: 'Revenus' },
              ...(savings.length ? [{ value: 'saving' as const, label: 'Épargne' }] : []),
              ...(debts.length ? [{ value: 'debt' as const, label: 'Crédits' }] : [])
            ]}
          />
          <Segmented<'month' | 'all'>
            value={scope}
            onChange={setScope}
            options={[
              { value: 'month', label: 'Mois' },
              { value: 'all', label: 'Tout l’historique' }
            ]}
          />
        </div>
        {scope === 'month' && <MonthSwitcher />}
      </div>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            illustration={<ListIllustration />}
            title={filtersActive ? 'Aucun résultat' : 'Aucune transaction'}
            message={filtersActive ? 'Essayez d’autres mots-clés ou retirez des filtres.' : 'Ajoutez une dépense ou importez un relevé bancaire au format CSV.'}
            action={
              filtersActive ? (
                <Button
                  onClick={() => {
                    setQuery('')
                    setCategory('all')
                    setKind('all')
                    setAccount('all')
                  }}
                >
                  Réinitialiser les filtres
                </Button>
              ) : (
                <Button variant="primary" icon={<Plus size={16} />} onClick={() => openForm({ mode: 'create', type: 'expense' })}>
                  Ajouter une dépense
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="px-3 py-2">
              {groups.map((g) => (
                <div key={g.key} className="py-1">
                  {g.label && <div className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-faint uppercase">{g.label}</div>}
                  {g.items.map((t) => (
                    <TransactionRow key={t.id} tx={t} showDate={!g.label} />
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-line px-6 py-3.5 text-[13px] text-muted">
              <span>
                {filtered.length} transaction{filtered.length > 1 ? 's' : ''}
              </span>
              <span className="num flex gap-5">
                <span>
                  Dépenses <span className="font-semibold text-ink">{money(totals.expenses)}</span>
                </span>
                <span>
                  Revenus <span className="font-semibold text-emerald-600 dark:text-emerald-400">{money(totals.income)}</span>
                </span>
                {totals.savings !== 0 && (
                  <span>
                    Épargne <span className="font-semibold text-ink">{money(totals.savings)}</span>
                  </span>
                )}
                {totals.debts !== 0 && (
                  <span>
                    Crédits <span className="font-semibold text-ink">{money(totals.debts)}</span>
                  </span>
                )}
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  )
}
