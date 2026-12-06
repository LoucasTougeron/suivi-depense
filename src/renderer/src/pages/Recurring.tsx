import { ArrowDownRight, ArrowUpRight, Landmark, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { flowOf, type Flow } from '@shared/calc'
import { currentMonth, todayISO } from '@shared/dates'
import { centsToInput, parseAmount } from '@shared/money'
import { nextOccurrence } from '@shared/recurrence'
import type { Recurring, RecurringInput } from '@shared/types'
import { hasErrors, validateRecurring, type ValidationErrors } from '@shared/validation'
import { CalendarIllustration } from '@/components/Illustrations'
import { PageHeader } from '@/components/Shell'
import { Button, Card, ConfirmDialog, EmptyState, Field, IconButton, Input, Modal, Segmented, Select, Toggle, cx } from '@/components/ui'
import { formatDate } from '@/lib/format'
import { CategoryIcon, describeMovement } from '@/lib/icons'
import { useApp } from '@/lib/store'

export function RecurringPage() {
  const { recurring, categoryById, savingById, debtById, money, reload, toast } = useApp()
  const [editing, setEditing] = useState<Recurring | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Recurring | null>(null)

  const active = recurring.filter((r) => r.active)
  const sum = (flows: Flow[]): number => active.filter((r) => flows.includes(flowOf(r))).reduce((s, r) => s + (r.type === 'expense' ? r.amount : -r.amount), 0)
  // Les mensualités de crédit comptent dans les charges fixes ; l'épargne automatique est retirée du reste.
  const monthlyExpenses = sum(['expense', 'debt'])
  const monthlyIncome = -sum(['income'])
  const monthlySavings = sum(['saving'])
  const today = todayISO()

  const toggle = async (r: Recurring, value: boolean): Promise<void> => {
    await window.api.recurring.update(r.id, { ...r, active: value })
    await reload()
    toast(value ? 'Récurrence réactivée' : 'Récurrence mise en pause')
  }

  return (
    <>
      <PageHeader
        title="Récurrentes"
        subtitle="Loyer, abonnements, salaire… générés automatiquement chaque mois"
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
            Nouvelle récurrence
          </Button>
        }
      />

      {recurring.length > 0 && (
        <div className="mb-4 grid grid-cols-3 gap-4">
          <Card className="px-6 py-5">
            <div className="text-[13px] font-medium text-muted">Charges fixes / mois</div>
            <div className="num mt-1.5 text-2xl font-semibold tracking-tight">{money(monthlyExpenses)}</div>
          </Card>
          <Card className="px-6 py-5">
            <div className="text-[13px] font-medium text-muted">Revenus fixes / mois</div>
            <div className="num mt-1.5 text-2xl font-semibold tracking-tight text-emerald-600 dark:text-emerald-400">{money(monthlyIncome)}</div>
          </Card>
          <Card className="px-6 py-5">
            <div className="text-[13px] font-medium text-muted">{monthlySavings ? 'Reste après charges et épargne' : 'Reste après charges fixes'}</div>
            <div className="num mt-1.5 text-2xl font-semibold tracking-tight">{money(monthlyIncome - monthlyExpenses - monthlySavings, { signed: true })}</div>
          </Card>
        </div>
      )}

      <Card>
        {recurring.length === 0 ? (
          <EmptyState
            illustration={<CalendarIllustration />}
            title="Aucune dépense récurrente"
            message="Ajoutez votre loyer ou vos abonnements : ils seront créés automatiquement chaque mois, à la date choisie."
            action={
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing('new')}>
                Ajouter une récurrence
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-line">
            {recurring.map((r) => {
              const { style, name } = describeMovement(r, { categoryById, savingById, debtById })
              const linked = r.savingId !== null || r.debtId !== null
              return (
                <div key={r.id} className={cx('group flex items-center gap-4 px-5 py-3.5 transition-opacity', !r.active && 'opacity-55')}>
                  <CategoryIcon category={style} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{r.note}</div>
                    <div className="truncate text-xs text-muted">
                      {name} · le {r.dayOfMonth === 1 ? '1er' : r.dayOfMonth} de chaque mois
                      {r.active ? <> · prochaine le {formatDate(nextOccurrence(r, today))}</> : ' · en pause'}
                    </div>
                  </div>
                  <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <IconButton label="Modifier" onClick={() => setEditing(r)}>
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton label="Supprimer" className="hover:text-rose-500" onClick={() => setDeleting(r)}>
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                  <span className={cx('num w-28 text-right text-sm font-semibold', r.type === 'income' && !linked && 'text-emerald-600 dark:text-emerald-400')}>
                    {r.type === 'income' ? '+' : '−'}
                    {money(r.amount)}
                  </span>
                  <Toggle checked={r.active} onChange={(v) => void toggle(r, v)} label={r.active ? 'Mettre en pause' : 'Réactiver'} />
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nouvelle récurrence' : 'Modifier la récurrence'}>
        {editing !== null && <RecurringForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Supprimer la récurrence ?"
        message={<>« {deleting?.note} » ne sera plus générée. Les transactions déjà créées sont conservées.</>}
        confirmLabel="Supprimer"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await window.api.recurring.remove(deleting.id)
          await reload()
          toast('Récurrence supprimée')
        }}
      />
    </>
  )
}

function RecurringForm({ initial, onDone }: { initial: Recurring | null; onDone: () => void }) {
  const { categories, accounts, savings, debts, reload, toast } = useApp()
  const [flow, setFlow] = useState<Flow>(initial ? flowOf(initial) : 'expense')
  const [savingId, setSavingId] = useState<number | null>(initial?.savingId ?? savings[0]?.id ?? null)
  const [debtId, setDebtId] = useState<number | null>(initial?.debtId ?? debts[0]?.id ?? null)
  const [accountId, setAccountId] = useState<number | null>(initial ? initial.accountId : (accounts[0]?.id ?? null))
  // Un retrait d'épargne récurrent existant garde son sens ; les nouveaux sont des versements.
  const type = flow === 'income' || (flow === 'saving' && initial?.savingId != null && initial.type === 'income') ? 'income' : 'expense'
  const [note, setNote] = useState(initial?.note ?? '')
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amount) : '')
  const [categoryId, setCategoryId] = useState<number | null>(initial ? initial.categoryId : (categories[0]?.id ?? null))
  const [day, setDay] = useState(String(initial?.dayOfMonth ?? new Date().getDate()))
  const [startMonth, setStartMonth] = useState(initial?.startMonth ?? currentMonth())
  const [errors, setErrors] = useState<ValidationErrors<RecurringInput>>({})

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const cents = parseAmount(amount)
    const input: RecurringInput = {
      type,
      note: note.trim(),
      amount: cents ?? NaN,
      categoryId: flow === 'expense' || flow === 'income' ? categoryId : null,
      accountId,
      savingId: flow === 'saving' ? savingId : null,
      debtId: flow === 'debt' ? debtId : null,
      dayOfMonth: Number(day),
      startMonth,
      active: initial?.active ?? true
    }
    const errs = validateRecurring(input)
    if (cents === null) errs.amount = 'Saisissez un montant'
    setErrors(errs)
    if (hasErrors(errs)) return
    try {
      if (initial) await window.api.recurring.update(initial.id, input)
      else await window.api.recurring.create(input)
      await reload()
      toast(initial ? 'Récurrence modifiée' : 'Récurrence créée', { tone: 'success' })
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', { tone: 'error' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Segmented<Flow>
        className="w-full"
        value={flow}
        onChange={(f) => {
          setFlow(f)
          if (!initial) setCategoryId(f === 'expense' ? (categories[0]?.id ?? null) : null)
        }}
        options={[
          { value: 'expense', label: <><ArrowDownRight size={15} /> Dépense</> },
          { value: 'income', label: <><ArrowUpRight size={15} /> Revenu</> },
          ...(savings.length ? [{ value: 'saving' as const, label: <><PiggyBank size={15} /> Épargne</> }] : []),
          ...(debts.length ? [{ value: 'debt' as const, label: <><Landmark size={15} /> Crédit</> }] : [])
        ]}
      />
      <Field label="Nom" error={errors.note}>
        <Input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder={flow === 'expense' ? 'Loyer, Netflix…' : flow === 'income' ? 'Salaire…' : flow === 'saving' ? 'Virement Livret A…' : 'Mensualité prêt…'} invalid={!!errors.note} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant" error={errors.amount}>
          <Input inputMode="decimal" className="num" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" invalid={!!errors.amount} />
        </Field>
        {flow === 'saving' ? (
          <Field label="Épargne">
            <Select value={savingId ?? ''} onChange={(e) => setSavingId(Number(e.target.value))}>
              {savings.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : flow === 'debt' ? (
          <Field label="Crédit">
            <Select value={debtId ?? ''} onChange={(e) => setDebtId(Number(e.target.value))}>
              {debts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label="Catégorie">
            <Select value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">{type === 'income' ? 'Aucune' : 'Sans catégorie'}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Jour du mois" error={errors.dayOfMonth} hint="Ramené au dernier jour si le mois est plus court">
          <Input type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} invalid={!!errors.dayOfMonth} />
        </Field>
        <Field label="À partir de" error={errors.startMonth} hint="Les mois passés seront rattrapés">
          <Input type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} invalid={!!errors.startMonth} />
        </Field>
        {accounts.length > 0 && (
          <div className="col-span-2">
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
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={onDone}>Annuler</Button>
        <Button type="submit" variant="primary">
          {initial ? 'Enregistrer' : 'Créer'}
        </Button>
      </div>
    </form>
  )
}
