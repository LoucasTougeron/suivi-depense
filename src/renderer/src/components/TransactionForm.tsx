import { ArrowDownRight, ArrowUpRight, Landmark, PiggyBank } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { flowOf, type Flow } from '@shared/calc'
import { monthOf, todayISO } from '@shared/dates'
import { centsToInput, parseAmount } from '@shared/money'
import type { TransactionInput } from '@shared/types'
import { hasErrors, validateTransaction, type ValidationErrors } from '@shared/validation'
import { CategoryIcon } from '@/lib/icons'
import { useApp } from '@/lib/store'
import { Button, Field, Input, Modal, Segmented, Select, cx } from './ui'

const CURRENCY_SYMBOL: Record<string, string> = { EUR: '€', USD: '$', GBP: '£', CHF: 'CHF', CAD: '$', JPY: '¥' }

export function TransactionFormModal() {
  const { form, closeForm } = useApp()
  // `key` force un nouvel état quand on passe d'une transaction à une autre.
  const key = form ? (form.mode === 'edit' ? `e${form.transaction.id}` : `c${form.type}-${form.savingId ?? ''}-${form.debtId ?? ''}`) : 'closed'
  return (
    <Modal open={form !== null} onClose={closeForm} title={form?.mode === 'edit' ? 'Modifier la transaction' : 'Nouvelle transaction'}>
      {form && <TransactionForm key={key} />}
    </Modal>
  )
}

function TransactionForm() {
  const { form, closeForm, categories, transactions, accounts, savings, savingById, debts, debtById, settings, reload, toast, setMonth } = useApp()
  const editing = form?.mode === 'edit' ? form.transaction : null

  const lastUsedCategory = useMemo(
    () => transactions.find((t) => t.type === 'expense' && t.categoryId !== null)?.categoryId ?? categories[0]?.id ?? null,
    [transactions, categories]
  )

  const preset = form?.mode === 'create' ? form : null
  const initialFlow: Flow = editing ? flowOf(editing) : preset?.savingId ? 'saving' : preset?.debtId ? 'debt' : (preset?.type ?? 'expense')
  const [flow, setFlow] = useState<Flow>(initialFlow)
  const [savingId, setSavingId] = useState<number | null>(editing?.savingId ?? preset?.savingId ?? savings[0]?.id ?? null)
  const [debtId, setDebtId] = useState<number | null>(editing?.debtId ?? preset?.debtId ?? debts[0]?.id ?? null)
  // Épargne : un versement sort du compte (dépense), un retrait y revient (revenu).
  const [withdrawal, setWithdrawal] = useState(editing?.savingId != null ? editing.type === 'income' : preset?.savingId != null && preset.type === 'income')
  const [accountId, setAccountId] = useState<number | null>(
    editing ? editing.accountId : (transactions.find((t) => t.accountId !== null)?.accountId ?? accounts[0]?.id ?? null)
  )
  // Montant proposé : la mensualité du crédit ou le versement prévu de l'épargne.
  const suggested = (f: Flow, sId: number | null, dId: number | null): string => {
    const cents = f === 'debt' && dId !== null ? debtById.get(dId)?.monthlyPayment : f === 'saving' && sId !== null ? savingById.get(sId)?.monthly : null
    return cents ? centsToInput(cents) : ''
  }
  const [amount, setAmount] = useState(editing ? centsToInput(editing.amount) : withdrawal ? '' : suggested(initialFlow, savingId, debtId))
  const [categoryId, setCategoryId] = useState<number | null>(
    editing ? editing.categoryId : initialFlow === 'expense' ? lastUsedCategory : null
  )
  const [date, setDate] = useState(editing?.date ?? todayISO())
  const [note, setNote] = useState(editing?.note ?? '')
  const [errors, setErrors] = useState<ValidationErrors<TransactionInput>>({})
  const [submitting, setSubmitting] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    amountRef.current?.focus()
    amountRef.current?.select()
  }, [])

  const type = flow === 'income' || (flow === 'saving' && withdrawal) ? 'income' : 'expense'

  const changeFlow = (f: Flow): void => {
    setFlow(f)
    if (!editing) {
      setCategoryId(f === 'expense' ? lastUsedCategory : null)
      if (!amount.trim() || amount === suggested(flow, savingId, debtId)) setAmount(suggested(f, savingId, debtId))
    }
    amountRef.current?.focus()
  }

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (submitting) return
    const cents = parseAmount(amount)
    const input: TransactionInput = {
      type,
      amount: cents ?? NaN,
      categoryId: flow === 'expense' || flow === 'income' ? categoryId : null,
      date,
      note: note.trim(),
      accountId,
      savingId: flow === 'saving' ? savingId : null,
      debtId: flow === 'debt' ? debtId : null
    }
    const errs = validateTransaction(input)
    if (cents === null) errs.amount = amount.trim() ? 'Montant invalide' : 'Saisissez un montant'
    setErrors(errs)
    if (hasErrors(errs)) {
      amountRef.current?.focus()
      return
    }
    setSubmitting(true)
    try {
      if (editing) {
        await window.api.transactions.update(editing.id, input)
        toast('Transaction modifiée', { tone: 'success' })
      } else {
        await window.api.transactions.create(input)
        const added: Record<Flow, string> = { expense: 'Dépense ajoutée', income: 'Revenu ajouté', saving: withdrawal ? 'Retrait enregistré' : 'Versement enregistré', debt: 'Remboursement enregistré' }
        toast(added[flow], { tone: 'success' })
        setMonth(monthOf(date))
      }
      await reload()
      closeForm()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur inattendue', { tone: 'error' })
      setSubmitting(false)
    }
  }

  const symbol = CURRENCY_SYMBOL[settings.currency] ?? settings.currency

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Segmented<Flow>
        className="w-full"
        value={flow}
        onChange={changeFlow}
        options={[
          { value: 'expense', label: <><ArrowDownRight size={15} /> Dépense</> },
          { value: 'income', label: <><ArrowUpRight size={15} /> Revenu</> },
          ...(savings.length ? [{ value: 'saving' as const, label: <><PiggyBank size={15} /> Épargne</> }] : []),
          ...(debts.length ? [{ value: 'debt' as const, label: <><Landmark size={15} /> Crédit</> }] : [])
        ]}
      />

      <div>
        <div
          className={cx(
            'flex items-baseline rounded-2xl border bg-surface-2/60 px-5 py-4 transition-[border-color,box-shadow] focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/15',
            errors.amount ? 'border-rose-400' : 'border-line'
          )}
        >
          <input
            ref={amountRef}
            inputMode="decimal"
            aria-label="Montant"
            placeholder="0,00"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              if (errors.amount) setErrors((x) => ({ ...x, amount: undefined }))
            }}
            className="num w-full bg-transparent text-4xl font-semibold tracking-tight text-ink outline-none placeholder:text-faint"
          />
          <span className="ml-2 text-2xl font-medium text-faint">{symbol}</span>
        </div>
        {errors.amount && <p className="mt-1.5 text-xs text-rose-500">{errors.amount}</p>}
      </div>

      {flow === 'saving' && (
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <Field label="Épargne">
            <Select value={savingId ?? ''} onChange={(e) => setSavingId(Number(e.target.value))}>
              {savings.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Segmented<'in' | 'out'>
            value={withdrawal ? 'out' : 'in'}
            onChange={(v) => setWithdrawal(v === 'out')}
            options={[
              { value: 'in', label: 'Versement' },
              { value: 'out', label: 'Retrait' }
            ]}
          />
        </div>
      )}

      {flow === 'debt' && (
        <Field label="Crédit remboursé" hint="Les intérêts du mois sont déduits, le reste diminue le capital restant dû.">
          <Select value={debtId ?? ''} onChange={(e) => setDebtId(Number(e.target.value))}>
            {debts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {(flow === 'expense' || flow === 'income') && (
      <div>
        <span className="mb-2 block text-[13px] font-medium text-muted">Catégorie{type === 'income' && ' (facultative)'}</span>
        <div className="grid grid-cols-5 gap-1.5">
          {type === 'income' && (
            <CategoryChip label="Aucune" selected={categoryId === null} onClick={() => setCategoryId(null)} category={{ color: '#10b981', icon: 'piggy-bank' }} />
          )}
          {categories.map((c) => (
            <CategoryChip key={c.id} label={c.name} category={c} selected={categoryId === c.id} onClick={() => setCategoryId(c.id)} />
          ))}
        </div>
      </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" error={errors.date}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.date} required />
        </Field>
        {accounts.length > 0 && (
          <Field label="Compte / moyen de paiement">
            <Select value={accountId ?? ''} onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Non précisé</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="col-span-2">
          <Field label="Note" error={errors.note}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Facultatif" maxLength={500} />
          </Field>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-faint">
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-sans">Entrée</kbd> pour valider
        </span>
        <div className="flex gap-2">
          <Button onClick={closeForm}>Annuler</Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {editing ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function CategoryChip({
  label,
  category,
  selected,
  onClick
}: {
  label: string
  category: { color: string; icon: string }
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={label}
      className={cx(
        'flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-medium transition-all',
        selected ? 'border-indigo-500 bg-indigo-500/8 text-ink ring-2 ring-indigo-500/20' : 'border-transparent text-muted hover:bg-surface-2'
      )}
    >
      <CategoryIcon category={category} size="sm" />
      <span className="w-full truncate">{label}</span>
    </button>
  )
}
