import { ArrowDownToLine, ArrowUpFromLine, CalendarClock, Check, Link2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { currentMonth, monthRange } from '@shared/dates'
import { CATEGORY_COLORS, pickColor } from '@shared/defaults'
import { centsToInput, parseAmount } from '@shared/money'
import { goalStatus, savedInMonth, savingBalances, savingsHistory } from '@shared/savings'
import type { Goal, GoalInput, Saving, SavingInput } from '@shared/types'
import { hasErrors, validateGoal, validateSaving, type ValidationErrors } from '@shared/validation'
import { SavingsArea } from '@/components/Charts'
import { TargetIllustration, WalletIllustration } from '@/components/Illustrations'
import { PageHeader } from '@/components/Shell'
import { Button, Card, CardHeader, ColorPicker, ConfirmDialog, EmptyState, Field, IconButton, Input, Modal, ProgressBar, Select, Stat, cx } from '@/components/ui'
import { formatMonth } from '@/lib/format'
import { CategoryIcon, savingStyle } from '@/lib/icons'
import { useApp } from '@/lib/store'

export function SavingsPage() {
  const { savings, goals, transactions, savingById, money, openForm, reload, toast } = useApp()
  const [editing, setEditing] = useState<Saving | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ saving: Saving; usage: number } | null>(null)
  const [editingGoal, setEditingGoal] = useState<Goal | 'new' | null>(null)
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null)

  const month = currentMonth()
  const balances = useMemo(() => savingBalances(savings, transactions), [savings, transactions])
  const history = useMemo(() => savingsHistory(savings, transactions, monthRange(month, 12)), [savings, transactions, month])
  const statuses = useMemo(() => goals.map((goal) => ({ goal, status: goalStatus(goal, balances, month) })), [goals, balances, month])

  const total = [...balances.values()].reduce((s, v) => s + v, 0)
  const savedThisMonth = savings.reduce((s, x) => s + savedInMonth(x.id, transactions, month), 0)
  const plannedThisMonth = savings.reduce((s, x) => s + (x.monthly ?? 0), 0)
  const reached = statuses.filter((s) => s.status.done).length

  return (
    <>
      <PageHeader
        title="Épargne et objectifs"
        subtitle="Où est votre argent de côté, et à quoi il est destiné"
        actions={
          <>
            <Button size="sm" icon={<Plus size={15} />} onClick={() => setEditingGoal('new')}>
              Nouvel objectif
            </Button>
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
              Nouvelle épargne
            </Button>
          </>
        }
      />

      {savings.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<WalletIllustration />}
            title="Aucune épargne suivie"
            message="Ajoutez un livret, un PEA ou une simple cagnotte avec son solde actuel. Vos versements seront comptés à part des dépenses."
            action={
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing('new')}>
                Ajouter une épargne
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Épargne totale" value={money(total)} hint={`${savings.length} enveloppe${savings.length > 1 ? 's' : ''}`} />
            <Stat
              label="Mis de côté ce mois-ci"
              value={money(savedThisMonth, { signed: true })}
              hint={plannedThisMonth ? `${money(plannedThisMonth)} prévus` : 'Aucun versement mensuel prévu'}
              tone={plannedThisMonth && savedThisMonth >= plannedThisMonth ? 'good' : undefined}
            />
            <Stat label="Objectifs atteints" value={`${reached} / ${goals.length}`} hint={goals.length ? undefined : 'Aucun objectif défini'} />
          </div>

          <Card className="mt-4">
            <CardHeader title="Évolution de l’épargne" subtitle="Solde total en fin de mois, sur 12 mois" />
            <div className="px-3 pt-3 pb-4">
              <SavingsArea data={history} />
            </div>
          </Card>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {savings.map((s) => {
              const saved = savedInMonth(s.id, transactions, month)
              return (
                <Card key={s.id} className="px-5 py-5">
                  <div className="flex items-center gap-3">
                    <CategoryIcon category={savingStyle(s)} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{s.name}</div>
                      <div className="num text-xs text-muted">Départ {money(s.initialBalance)}</div>
                    </div>
                    <IconButton label="Modifier" onClick={() => setEditing(s)}>
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton label="Supprimer" className="hover:text-rose-500" onClick={async () => setDeleting({ saving: s, usage: await window.api.savings.usage(s.id) })}>
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                  <div className="num mt-4 text-2xl font-semibold tracking-tight">{money(balances.get(s.id) ?? 0)}</div>
                  {s.monthly !== null ? (
                    <>
                      <div className="num mt-3 mb-1.5 flex justify-between text-xs text-muted">
                        <span>Ce mois-ci</span>
                        <span>
                          <span className="font-semibold text-ink">{money(saved)}</span> / {money(s.monthly)}
                        </span>
                      </div>
                      <ProgressBar ratio={Math.max(0, saved) / s.monthly} level="ok" color={s.color} />
                    </>
                  ) : (
                    <div className="num mt-3 text-xs text-muted">Ce mois-ci : {money(saved, { signed: true })}</div>
                  )}
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="primary" icon={<ArrowDownToLine size={14} />} onClick={() => openForm({ mode: 'create', type: 'expense', savingId: s.id })}>
                      Verser
                    </Button>
                    <Button size="sm" icon={<ArrowUpFromLine size={14} />} onClick={() => openForm({ mode: 'create', type: 'income', savingId: s.id })}>
                      Retirer
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}

      <h2 className="mt-10 mb-3 text-[13px] font-semibold tracking-wide text-faint uppercase">Objectifs</h2>
      {goals.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<TargetIllustration />}
            title="Aucun objectif"
            message="Fonds d’urgence, voyage, apport… Fixez un montant et une échéance : l’appli calcule ce qu’il faut mettre de côté chaque mois."
            action={
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditingGoal('new')}>
                Créer un objectif
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {statuses.map(({ goal, status }) => {
            const linked = goal.savingId !== null ? savingById.get(goal.savingId) : undefined
            return (
              <Card key={goal.id} className="px-5 py-5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">{goal.name}</span>
                      {status.done && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check size={11} strokeWidth={3} /> Atteint
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted">
                      <Link2 size={12} className="shrink-0" />
                      {linked ? `Suit le solde de ${linked.name}` : 'Suivi manuel'}
                    </div>
                  </div>
                  <IconButton label="Modifier" onClick={() => setEditingGoal(goal)}>
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton label="Supprimer" className="hover:text-rose-500" onClick={() => setDeletingGoal(goal)}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
                <div className="num mt-4 mb-2 flex items-baseline justify-between">
                  <span className="text-lg font-semibold tracking-tight">
                    {money(status.current)} <span className="text-sm font-normal text-faint">/ {money(goal.target)}</span>
                  </span>
                  <span className="text-[13px] font-medium text-muted">{Math.floor(status.ratio * 100)} %</span>
                </div>
                <ProgressBar ratio={status.ratio} level="ok" color={status.done ? '#10b981' : (linked?.color ?? '#6366f1')} />
                <div className={cx('mt-3 flex items-center gap-1.5 text-xs', status.late ? 'text-rose-500' : 'text-muted')}>
                  <CalendarClock size={13} className="shrink-0" />
                  <GoalHint goal={goal} status={status} />
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nouvelle épargne' : 'Modifier l’épargne'}>
        {editing !== null && <SavingForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>

      <Modal open={editingGoal !== null} onClose={() => setEditingGoal(null)} title={editingGoal === 'new' ? 'Nouvel objectif' : 'Modifier l’objectif'}>
        {editingGoal !== null && (
          <GoalForm key={editingGoal === 'new' ? 'new' : editingGoal.id} initial={editingGoal === 'new' ? null : editingGoal} onDone={() => setEditingGoal(null)} />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Supprimer « ${deleting?.saving.name} » ?`}
        message={
          deleting?.usage
            ? `Ses ${deleting.usage} mouvement${deleting.usage > 1 ? 's' : ''} (versements et retraits) et ses versements récurrents seront supprimés aussi. Les objectifs liés passeront en suivi manuel.`
            : 'Aucun mouvement n’est enregistré sur cette épargne. Ses versements récurrents seront supprimés et les objectifs liés passeront en suivi manuel.'
        }
        confirmLabel="Supprimer"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await window.api.savings.remove(deleting.saving.id)
          await reload()
          toast('Épargne supprimée')
        }}
      />

      <ConfirmDialog
        open={deletingGoal !== null}
        title={`Supprimer « ${deletingGoal?.name} » ?`}
        message="L’objectif disparaît, l’épargne et ses mouvements ne sont pas touchés."
        confirmLabel="Supprimer"
        danger
        onClose={() => setDeletingGoal(null)}
        onConfirm={async () => {
          if (!deletingGoal) return
          await window.api.goals.remove(deletingGoal.id)
          await reload()
          toast('Objectif supprimé')
        }}
      />
    </>
  )
}

function GoalHint({ goal, status }: { goal: Goal; status: ReturnType<typeof goalStatus> }) {
  const { money } = useApp()
  if (status.done) return <span>Objectif atteint{goal.deadline ? ` · échéance ${formatMonth(goal.deadline).toLowerCase()}` : ''}</span>
  if (goal.deadline === null || status.monthlyNeeded === null) return <span className="num">Reste {money(status.remaining)} · sans échéance</span>
  if (status.late)
    return (
      <span className="num">
        Échéance dépassée ({formatMonth(goal.deadline).toLowerCase()}) · reste {money(status.remaining)}
      </span>
    )
  return (
    <span className="num">
      <span className="font-semibold text-ink">{money(status.monthlyNeeded)} / mois</span> pendant {status.monthsLeft} mois pour {formatMonth(goal.deadline).toLowerCase()}
    </span>
  )
}

function SavingForm({ initial, onDone }: { initial: Saving | null; onDone: () => void }) {
  const { savings, reload, toast } = useApp()
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? pickColor(savings.map((s) => s.color)))
  const [balance, setBalance] = useState(initial ? centsToInput(initial.initialBalance) : '')
  const [monthly, setMonthly] = useState(initial?.monthly ? centsToInput(initial.monthly) : '')
  const [errors, setErrors] = useState<ValidationErrors<SavingInput>>({})

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const initialBalance = balance.trim() ? parseAmount(balance) : 0
    const monthlyCents = monthly.trim() ? parseAmount(monthly) : null
    const input: SavingInput = { name: name.trim(), color, initialBalance: initialBalance ?? NaN, monthly: monthly.trim() ? (monthlyCents ?? NaN) : null }
    const errs = validateSaving(input)
    if (savings.some((s) => s.id !== initial?.id && s.name.toLowerCase() === input.name.toLowerCase())) errs.name = 'Cette épargne existe déjà'
    setErrors(errs)
    if (hasErrors(errs)) return
    try {
      if (initial) await window.api.savings.update(initial.id, input)
      else await window.api.savings.create(input)
      await reload()
      toast(initial ? 'Épargne modifiée' : 'Épargne créée', { tone: 'success' })
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', { tone: 'error' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="flex items-end gap-3">
        <CategoryIcon category={savingStyle({ color })} size="lg" />
        <div className="flex-1">
          <Field label="Nom" error={errors.name}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Livret A, PEA, cagnotte vacances…" invalid={!!errors.name} />
          </Field>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Solde de départ" error={errors.initialBalance} hint="Ce qu’il y a dessus aujourd’hui, avant vos saisies">
          <Input inputMode="decimal" className="num" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0,00" invalid={!!errors.initialBalance} />
        </Field>
        <Field label="Versement mensuel prévu" error={errors.monthly} hint="Facultatif, sert au prévu / réel">
          <Input inputMode="decimal" className="num" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="Facultatif" invalid={!!errors.monthly} />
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

function GoalForm({ initial, onDone }: { initial: Goal | null; onDone: () => void }) {
  const { savings, reload, toast } = useApp()
  const [name, setName] = useState(initial?.name ?? '')
  const [target, setTarget] = useState(initial ? centsToInput(initial.target) : '')
  const [deadline, setDeadline] = useState(initial?.deadline ?? '')
  const [savingId, setSavingId] = useState<number | null>(initial ? initial.savingId : (savings[0]?.id ?? null))
  const [saved, setSaved] = useState(initial?.saved ? centsToInput(initial.saved) : '')
  const [errors, setErrors] = useState<ValidationErrors<GoalInput>>({})

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const savedCents = savingId === null && saved.trim() ? parseAmount(saved) : 0
    const input: GoalInput = {
      name: name.trim(),
      target: parseAmount(target) ?? NaN,
      deadline: deadline || null,
      savingId,
      saved: savedCents ?? NaN
    }
    const errs = validateGoal(input)
    setErrors(errs)
    if (hasErrors(errs)) return
    try {
      if (initial) await window.api.goals.update(initial.id, input)
      else await window.api.goals.create(input)
      await reload()
      toast(initial ? 'Objectif modifié' : 'Objectif créé', { tone: 'success' })
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', { tone: 'error' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Nom" error={errors.name}>
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Fonds d’urgence, voyage, apport…" invalid={!!errors.name} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant à atteindre" error={errors.target}>
          <Input inputMode="decimal" className="num" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,00" invalid={!!errors.target} />
        </Field>
        <Field label="Échéance" error={errors.deadline} hint="Facultative">
          <Input type="month" value={deadline} onChange={(e) => setDeadline(e.target.value)} invalid={!!errors.deadline} />
        </Field>
      </div>
      <Field label="Avancement" hint={savingId !== null ? 'L’objectif avance avec le solde de cette épargne.' : 'Vous mettez le montant à jour vous-même.'}>
        <Select value={savingId ?? ''} onChange={(e) => setSavingId(e.target.value ? Number(e.target.value) : null)}>
          {savings.map((s) => (
            <option key={s.id} value={s.id}>
              Suivre le solde de {s.name}
            </option>
          ))}
          <option value="">Suivi manuel</option>
        </Select>
      </Field>
      {savingId === null && (
        <Field label="Déjà mis de côté" error={errors.saved}>
          <Input inputMode="decimal" className="num" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0,00" invalid={!!errors.saved} />
        </Field>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={onDone}>Annuler</Button>
        <Button type="submit" variant="primary">
          {initial ? 'Enregistrer' : 'Créer'}
        </Button>
      </div>
    </form>
  )
}
