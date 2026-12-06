import { HandCoins, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { monthlyHistory } from '@shared/calc'
import { addMonths, currentMonth } from '@shared/dates'
import { DEBT_RATIO_LIMIT, debtRatio, debtState, payoff, payoffPlan, type PayoffPlan } from '@shared/debts'
import { CATEGORY_COLORS, pickColor } from '@shared/defaults'
import { centsToInput, formatPercent, parseAmount } from '@shared/money'
import type { Cents, Debt, DebtInput } from '@shared/types'
import { hasErrors, validateDebt, type ValidationErrors } from '@shared/validation'
import { TargetIllustration } from '@/components/Illustrations'
import { PageHeader } from '@/components/Shell'
import { Button, Card, CardHeader, ColorPicker, ConfirmDialog, EmptyState, Field, IconButton, Input, Modal, ProgressBar, Stat, cx } from '@/components/ui'
import { formatDuration, formatMonth } from '@/lib/format'
import { CategoryIcon, debtStyle } from '@/lib/icons'
import { useApp } from '@/lib/store'

const formatRate = (rate: number): string => `${rate.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`

export function DebtsPage() {
  const { debts, transactions, settings, money, openForm, reload, toast } = useApp()
  const [editing, setEditing] = useState<Debt | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ debt: Debt; usage: number } | null>(null)

  const month = currentMonth()
  const rows = useMemo(
    () =>
      debts.map((debt) => {
        const state = debtState(debt, transactions)
        return { debt, state, end: payoff(state.remaining, debt.rate, debt.monthlyPayment) }
      }),
    [debts, transactions]
  )
  const open = rows.filter((r) => r.state.remaining > 0)

  const remaining = rows.reduce((s, r) => s + r.state.remaining, 0)
  const borrowed = rows.reduce((s, r) => s + r.debt.amount, 0)
  const repaid = rows.reduce((s, r) => s + r.state.repaid, 0)
  const monthly = open.reduce((s, r) => s + r.debt.monthlyPayment, 0)

  // Revenu de référence : le revenu prévu, sinon la moyenne des trois derniers mois complets.
  const income = useMemo(() => {
    if (settings.plannedIncome) return { amount: settings.plannedIncome, source: 'revenu prévu' }
    const last = monthlyHistory(transactions, addMonths(month, -1), 3).filter((m) => m.income > 0)
    if (!last.length) return null
    return { amount: Math.round(last.reduce((s, m) => s + m.income, 0) / last.length), source: 'revenu moyen des derniers mois' }
  }, [settings.plannedIncome, transactions, month])
  const ratio = income ? debtRatio(monthly, income.amount) : null

  return (
    <>
      <PageHeader
        title="Crédits"
        subtitle="Capital restant, mensualités et date de fin de vos crédits et dettes"
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
            Nouveau crédit
          </Button>
        }
      />

      {debts.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<TargetIllustration />}
            title="Aucun crédit suivi"
            message="Ajoutez un prêt ou une dette avec son capital restant, son taux et sa mensualité. Chaque remboursement fera baisser le capital restant dû."
            action={
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing('new')}>
                Ajouter un crédit
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4">
            <Stat label="Capital restant dû" value={money(remaining)} hint={`sur ${money(borrowed)} empruntés`} />
            <Stat label="Déjà remboursé" value={money(repaid)} hint={borrowed ? `${formatPercent((repaid / borrowed) * 100, false)} du capital` : undefined} tone="good" />
            <Stat label="Mensualités" value={money(monthly)} hint={`${open.length} crédit${open.length > 1 ? 's' : ''} en cours`} />
            <Stat
              label="Taux d’endettement"
              value={ratio === null ? '—' : formatPercent(ratio * 100, false)}
              hint={
                income
                  ? `${ratio !== null && ratio > DEBT_RATIO_LIMIT ? 'Au-dessus' : 'Sous'} le repère de ${DEBT_RATIO_LIMIT * 100} % · ${income.source}`
                  : 'Renseignez un revenu prévu dans Budget'
              }
              tone={ratio !== null && ratio > DEBT_RATIO_LIMIT ? 'bad' : undefined}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {rows.map(({ debt, state, end }) => (
              <Card key={debt.id} className="px-5 py-5">
                <div className="flex items-center gap-3">
                  <CategoryIcon category={debtStyle(debt)} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{debt.name}</div>
                    <div className="num text-xs text-muted">
                      {formatRate(debt.rate)} · {money(debt.monthlyPayment)} / mois
                    </div>
                  </div>
                  <IconButton label="Modifier" onClick={() => setEditing(debt)}>
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton label="Supprimer" className="hover:text-rose-500" onClick={async () => setDeleting({ debt, usage: await window.api.debts.usage(debt.id) })}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
                <div className="num mt-4 mb-2 flex items-baseline justify-between">
                  <span className="text-lg font-semibold tracking-tight">
                    {money(state.remaining)} <span className="text-sm font-normal text-faint">restants sur {money(debt.amount)}</span>
                  </span>
                  <span className="text-[13px] font-medium text-muted">{Math.floor(state.ratio * 100)} %</span>
                </div>
                <ProgressBar ratio={state.ratio} level="ok" color={state.remaining === 0 ? '#10b981' : debt.color} />
                <div className={cx('num mt-3 text-xs', end === null ? 'text-rose-500' : 'text-muted')}>
                  {state.remaining === 0
                    ? 'Crédit soldé'
                    : end === null
                      ? 'La mensualité ne couvre pas les intérêts : ce crédit ne se rembourse pas.'
                      : `Fin estimée en ${formatMonth(addMonths(month, end.months)).toLowerCase()} · ${end.months} mensualités · ${money(end.interest)} d’intérêts restants`}
                </div>
                {state.paid > 0 && (
                  <div className="num mt-1 text-xs text-muted">
                    Versé depuis le début du suivi : {money(state.paid)}, dont {money(state.interestPaid)} d’intérêts
                  </div>
                )}
                {state.remaining > 0 && (
                  <div className="mt-4">
                    <Button size="sm" variant="primary" icon={<HandCoins size={14} />} onClick={() => openForm({ mode: 'create', type: 'expense', debtId: debt.id })}>
                      Enregistrer un remboursement
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>

          {open.length > 0 && <Strategies debts={open.map((r) => ({ id: r.debt.id, name: r.debt.name, remaining: r.state.remaining, rate: r.debt.rate, monthly: r.debt.monthlyPayment }))} />}
        </>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nouveau crédit' : 'Modifier le crédit'}>
        {editing !== null && <DebtForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Supprimer « ${deleting?.debt.name} » ?`}
        message={
          deleting?.usage
            ? `Ses ${deleting.usage} remboursement${deleting.usage > 1 ? 's' : ''} et sa mensualité récurrente seront supprimés aussi.`
            : 'Aucun remboursement n’est enregistré sur ce crédit. Sa mensualité récurrente sera supprimée.'
        }
        confirmLabel="Supprimer"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await window.api.debts.remove(deleting.debt.id)
          await reload()
          toast('Crédit supprimé')
        }}
      />
    </>
  )
}

interface OpenDebt {
  id: number
  name: string
  remaining: Cents
  rate: number
  monthly: Cents
}

/** Compare le rythme actuel aux méthodes boule de neige et avalanche, avec un surplus mensuel facultatif. */
function Strategies({ debts }: { debts: OpenDebt[] }) {
  const { money } = useApp()
  const [extra, setExtra] = useState('')
  const extraCents = Math.max(0, parseAmount(extra) ?? 0)
  const month = currentMonth()

  const plans = useMemo(() => {
    // Rythme actuel : chaque crédit garde sa mensualité jusqu'au bout, sans report.
    const each = debts.map((d) => ({ id: d.id, end: payoff(d.remaining, d.rate, d.monthly) }))
    const current: PayoffPlan | null = each.some((e) => e.end === null)
      ? null
      : {
          months: Math.max(...each.map((e) => e.end!.months)),
          interest: each.reduce((s, e) => s + e.end!.interest, 0),
          order: each.map((e) => ({ id: e.id, month: e.end!.months })).sort((a, b) => a.month - b.month)
        }
    return [
      { key: 'current', label: 'Rythme actuel', hint: 'Chaque crédit garde sa mensualité, sans surplus', plan: current },
      { key: 'snowball', label: 'Boule de neige', hint: 'Le surplus va d’abord au plus petit solde : des victoires rapides', plan: payoffPlan(debts, extraCents, 'snowball') },
      { key: 'avalanche', label: 'Avalanche', hint: 'Le surplus va d’abord au taux le plus élevé : le moins d’intérêts', plan: payoffPlan(debts, extraCents, 'avalanche') }
    ]
  }, [debts, extraCents])

  const names = new Map(debts.map((d) => [d.id, d.name]))
  const baseline = plans[0].plan

  return (
    <Card className="mt-4">
      <CardHeader
        title="Méthodes de remboursement"
        subtitle="Une fois un crédit soldé, sa mensualité est reportée sur le suivant"
        right={
          <label className="flex items-center gap-2 text-[13px] text-muted">
            Surplus mensuel
            <Input inputMode="decimal" className="num w-28" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="0,00" aria-label="Surplus mensuel" />
          </label>
        }
      />
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-xs text-faint">
            <th className="px-6 py-2 text-left font-medium">Méthode</th>
            <th className="px-4 py-2 text-left font-medium">Ordre de remboursement</th>
            <th className="px-4 py-2 text-right font-medium">Fin</th>
            <th className="px-4 py-2 text-right font-medium">Intérêts restants</th>
            <th className="py-2 pr-6 pl-4 text-right font-medium">Économie</th>
          </tr>
        </thead>
        <tbody>
          {plans.map(({ key, label, hint, plan }) => {
            const saving = plan && baseline && key !== 'current' ? baseline.interest - plan.interest : null
            return (
              <tr key={key} className="border-t border-line align-top">
                <td className="px-6 py-3">
                  <div className="font-medium">{label}</div>
                  <div className="max-w-[260px] text-xs text-muted">{hint}</div>
                </td>
                <td className="px-4 py-3 text-[13px] text-muted">{plan ? plan.order.map((o) => names.get(o.id)).join(' → ') : '—'}</td>
                <td className="num px-4 py-3 text-right">
                  {plan ? (
                    <>
                      <div>{formatMonth(addMonths(month, plan.months))}</div>
                      <div className="text-xs text-muted">{formatDuration(plan.months)}</div>
                    </>
                  ) : (
                    <span className="text-rose-500">Jamais</span>
                  )}
                </td>
                <td className="num px-4 py-3 text-right">{plan ? money(plan.interest) : '—'}</td>
                <td className={cx('num py-3 pr-6 pl-4 text-right font-semibold', saving !== null && saving > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted')}>
                  {saving === null ? '—' : money(saving)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="px-6 pt-1 pb-4 text-xs text-muted">Estimation à taux et mensualités constants, hors assurance et frais. L’économie est calculée par rapport au rythme actuel.</p>
    </Card>
  )
}

function DebtForm({ initial, onDone }: { initial: Debt | null; onDone: () => void }) {
  const { debts, reload, toast } = useApp()
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? pickColor(debts.map((d) => d.color)))
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amount) : '')
  const [remaining, setRemaining] = useState(initial ? centsToInput(initial.remainingStart) : '')
  const [rate, setRate] = useState(initial ? String(initial.rate).replace('.', ',') : '')
  const [monthly, setMonthly] = useState(initial ? centsToInput(initial.monthlyPayment) : '')
  const [errors, setErrors] = useState<ValidationErrors<DebtInput>>({})

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const amountCents = parseAmount(amount) ?? NaN
    const input: DebtInput = {
      name: name.trim(),
      color,
      amount: amountCents,
      // Sans précision, on suppose que rien n'a encore été remboursé.
      remainingStart: remaining.trim() ? (parseAmount(remaining) ?? NaN) : amountCents,
      rate: rate.trim() ? Number(rate.replace(',', '.').replace('%', '').trim()) : 0,
      monthlyPayment: parseAmount(monthly) ?? NaN
    }
    const errs = validateDebt(input)
    setErrors(errs)
    if (hasErrors(errs)) return
    try {
      if (initial) await window.api.debts.update(initial.id, input)
      else await window.api.debts.create(input)
      await reload()
      toast(initial ? 'Crédit modifié' : 'Crédit créé', { tone: 'success' })
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', { tone: 'error' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="flex items-end gap-3">
        <CategoryIcon category={debtStyle({ color })} size="lg" />
        <div className="flex-1">
          <Field label="Nom" error={errors.name}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Prêt auto, prêt étudiant…" invalid={!!errors.name} />
          </Field>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant emprunté" error={errors.amount}>
          <Input inputMode="decimal" className="num" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" invalid={!!errors.amount} />
        </Field>
        <Field label="Capital restant dû" error={errors.remainingStart} hint={initial ? 'Au début du suivi, avant les remboursements saisis' : 'Aujourd’hui. Vide = rien de remboursé'}>
          <Input inputMode="decimal" className="num" value={remaining} onChange={(e) => setRemaining(e.target.value)} placeholder="Comme le montant" invalid={!!errors.remainingStart} />
        </Field>
        <Field label="Taux annuel (%)" error={errors.rate}>
          <Input inputMode="decimal" className="num" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0" invalid={!!errors.rate} />
        </Field>
        <Field label="Mensualité" error={errors.monthlyPayment}>
          <Input inputMode="decimal" className="num" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="0,00" invalid={!!errors.monthlyPayment} />
        </Field>
      </div>
      <ColorPicker value={color} onChange={setColor} colors={CATEGORY_COLORS} />
      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={onDone}>Annuler</Button>
        <Button type="submit" variant="primary">
          {initial ? 'Enregistrer' : 'Créer'}
        </Button>
      </div>
    </form>
  )
}
