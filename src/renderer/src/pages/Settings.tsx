import { Database, Download, Monitor, Moon, Pencil, Plus, RotateCcw, Sparkles, Sun, Trash2, Upload } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ACCOUNT_KINDS, CATEGORY_COLORS, CATEGORY_ICONS, CURRENCIES, pickColor } from '@shared/defaults'
import type { Account, AccountInput, AccountKind, Category, CategoryInput, ThemePreference } from '@shared/types'
import { hasErrors, validateAccount, validateCategory, type ValidationErrors } from '@shared/validation'
import { PageHeader } from '@/components/Shell'
import { Button, Card, CardHeader, ColorPicker, ConfirmDialog, Field, IconButton, Input, Modal, Segmented, Select, cx } from '@/components/ui'
import { CategoryIcon, ICONS, accountStyle } from '@/lib/icons'
import { useApp } from '@/lib/store'

export function SettingsPage() {
  const { settings, updateSettings, categories, accounts, reload, toast } = useApp()
  const [editingAccount, setEditingAccount] = useState<Account | 'new' | null>(null)
  const [deletingAccount, setDeletingAccount] = useState<{ account: Account; usage: number } | null>(null)
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ category: Category; usage: number } | null>(null)
  const [confirm, setConfirm] = useState<'demo' | 'reset' | null>(null)
  const [location, setLocation] = useState('')

  useEffect(() => {
    void window.api.data.location().then(setLocation)
  }, [])

  const importCsv = async (): Promise<void> => {
    try {
      const r = await window.api.data.importCsv()
      if (!r) return
      await reload()
      const parts = [`${r.imported} transaction(s) importée(s)`]
      if (r.createdCategories) parts.push(`${r.createdCategories} catégorie(s) créée(s)`)
      if (r.skipped) parts.push(`${r.skipped} ligne(s) ignorée(s)`)
      toast(parts.join(' · '), { tone: r.imported ? 'success' : 'error' })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Import impossible', { tone: 'error' })
    }
  }

  return (
    <>
      <PageHeader title="Paramètres" />

      <div className="space-y-4">
        <Card>
          <CardHeader title="Apparence" />
          <div className="divide-y divide-line px-6 pt-2 pb-2">
            <Row label="Thème" description="Suivre le système ou forcer un thème">
              <Segmented<ThemePreference>
                value={settings.theme}
                onChange={(theme) => void updateSettings({ theme })}
                options={[
                  { value: 'light', label: <><Sun size={14} /> Clair</> },
                  { value: 'system', label: <><Monitor size={14} /> Système</> },
                  { value: 'dark', label: <><Moon size={14} /> Sombre</> }
                ]}
              />
            </Row>
            <Row label="Devise" description="Utilisée pour l’affichage des montants">
              <Select value={settings.currency} onChange={(e) => void updateSettings({ currency: e.target.value })} className="w-60">
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Row>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Comptes et moyens de paiement"
            subtitle="Carte, espèces, compte joint… pour savoir d’où part chaque dépense"
            right={
              <Button size="sm" icon={<Plus size={14} />} onClick={() => setEditingAccount('new')}>
                Nouveau compte
              </Button>
            }
          />
          <div className="grid grid-cols-2 gap-1 px-3 pt-3 pb-3">
            {accounts.length === 0 && <p className="col-span-2 px-3 py-4 text-[13px] text-muted">Aucun compte. Les transactions sont enregistrées sans moyen de paiement.</p>}
            {accounts.map((a) => (
              <div key={a.id} className="group flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-surface-2/70">
                <CategoryIcon category={accountStyle(a)} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{a.name}</div>
                  <div className="text-xs text-muted">{ACCOUNT_KINDS.find((k) => k.value === a.kind)?.label}</div>
                </div>
                <div className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <IconButton label="Modifier" onClick={() => setEditingAccount(a)}>
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton
                    label="Supprimer"
                    className="hover:text-rose-500"
                    onClick={async () => setDeletingAccount({ account: a, usage: await window.api.accounts.usage(a.id) })}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Catégories"
            subtitle={`${categories.length} catégorie${categories.length > 1 ? 's' : ''}`}
            right={
              <Button size="sm" icon={<Plus size={14} />} onClick={() => setEditing('new')}>
                Nouvelle catégorie
              </Button>
            }
          />
          <div className="grid grid-cols-2 gap-1 px-3 pt-3 pb-3">
            {categories.map((c) => (
              <div key={c.id} className="group flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-surface-2/70">
                <CategoryIcon category={c} size="sm" />
                <span className="flex-1 truncate text-sm font-medium">{c.name}</span>
                <div className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <IconButton label="Modifier" onClick={() => setEditing(c)}>
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton
                    label="Supprimer"
                    className="hover:text-rose-500"
                    onClick={async () => setDeleting({ category: c, usage: await window.api.categories.usage(c.id) })}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Données" subtitle="Tout est stocké localement sur cet ordinateur, sans compte ni serveur." />
          <div className="divide-y divide-line px-6 pt-2 pb-2">
            <Row label="Importer un CSV" description="Relevé bancaire ou export de l’appli (colonnes date, montant, catégorie, note…)">
              <Button size="sm" icon={<Upload size={14} />} onClick={importCsv}>
                Importer
              </Button>
            </Row>
            <Row label="Exporter en CSV" description="Sauvegarde de toutes les transactions, lisible dans Excel">
              <Button
                size="sm"
                icon={<Download size={14} />}
                onClick={async () => {
                  if (await window.api.data.exportCsv()) toast('Export CSV enregistré', { tone: 'success' })
                }}
              >
                Exporter
              </Button>
            </Row>
            <Row label="Données d’exemple" description="Remplace vos données par 12 mois d’exemple pour découvrir l’appli">
              <Button size="sm" icon={<Sparkles size={14} />} onClick={() => setConfirm('demo')}>
                Charger des données d’exemple
              </Button>
            </Row>
            <Row label="Réinitialiser" description="Efface transactions, récurrences, comptes, épargnes, objectifs, crédits et catégories personnalisées">
              <Button size="sm" variant="ghost" className="text-rose-600 hover:text-rose-600 dark:text-rose-400" icon={<RotateCcw size={14} />} onClick={() => setConfirm('reset')}>
                Tout effacer
              </Button>
            </Row>
            <Row label="Emplacement" description={<span className="font-mono text-[11px] break-all" data-selectable>{location}</span>}>
              <Database size={16} className="text-faint" />
            </Row>
          </div>
        </Card>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nouvelle catégorie' : 'Modifier la catégorie'}>
        {editing !== null && <CategoryForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Supprimer « ${deleting?.category.name} » ?`}
        message={
          deleting?.usage
            ? `${deleting.usage} transaction${deleting.usage > 1 ? 's' : ''} deviendr${deleting.usage > 1 ? 'ont' : 'a'} « Sans catégorie ». Elles ne sont pas supprimées.`
            : 'Aucune transaction n’utilise cette catégorie.'
        }
        confirmLabel="Supprimer"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await window.api.categories.remove(deleting.category.id)
          await reload()
          toast('Catégorie supprimée')
        }}
      />

      <Modal open={editingAccount !== null} onClose={() => setEditingAccount(null)} title={editingAccount === 'new' ? 'Nouveau compte' : 'Modifier le compte'}>
        {editingAccount !== null && (
          <AccountForm key={editingAccount === 'new' ? 'new' : editingAccount.id} initial={editingAccount === 'new' ? null : editingAccount} onDone={() => setEditingAccount(null)} />
        )}
      </Modal>

      <ConfirmDialog
        open={deletingAccount !== null}
        title={`Supprimer « ${deletingAccount?.account.name} » ?`}
        message={
          deletingAccount?.usage
            ? `${deletingAccount.usage} transaction${deletingAccount.usage > 1 ? 's' : ''} rester${deletingAccount.usage > 1 ? 'ont' : 'a'} enregistrée${deletingAccount.usage > 1 ? 's' : ''}, sans compte associé.`
            : 'Aucune transaction n’utilise ce compte.'
        }
        confirmLabel="Supprimer"
        danger
        onClose={() => setDeletingAccount(null)}
        onConfirm={async () => {
          if (!deletingAccount) return
          await window.api.accounts.remove(deletingAccount.account.id)
          await reload()
          toast('Compte supprimé')
        }}
      />

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'demo' ? 'Charger les données d’exemple ?' : 'Tout effacer ?'}
        message={
          confirm === 'demo'
            ? 'Toutes vos données actuelles (transactions, récurrences, comptes, épargnes, objectifs, crédits, catégories) seront remplacées. Pensez à exporter vos transactions avant si besoin.'
            : 'Cette action est définitive. Exportez vos données en CSV si vous souhaitez les conserver.'
        }
        confirmLabel={confirm === 'demo' ? 'Charger' : 'Tout effacer'}
        danger={confirm === 'reset'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (confirm === 'demo') await window.api.data.loadDemo()
          else await window.api.data.reset()
          await reload()
          toast(confirm === 'demo' ? 'Données d’exemple chargées' : 'Données effacées', { tone: 'success' })
        }}
      />
    </>
  )
}

function Row({ label, description, children }: { label: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {description && <div className="mt-0.5 text-[13px] text-muted">{description}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function AccountForm({ initial, onDone }: { initial: Account | null; onDone: () => void }) {
  const { accounts, reload, toast } = useApp()
  const [name, setName] = useState(initial?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(initial?.kind ?? 'card')
  const [color, setColor] = useState(initial?.color ?? pickColor(accounts.map((a) => a.color)))
  const [errors, setErrors] = useState<ValidationErrors<AccountInput>>({})

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const input: AccountInput = { name: name.trim(), kind, color }
    const errs = validateAccount(input)
    if (accounts.some((a) => a.id !== initial?.id && a.name.toLowerCase() === input.name.toLowerCase())) errs.name = 'Ce compte existe déjà'
    setErrors(errs)
    if (hasErrors(errs)) return
    try {
      if (initial) await window.api.accounts.update(initial.id, input)
      else await window.api.accounts.create(input)
      await reload()
      toast(initial ? 'Compte modifié' : 'Compte créé', { tone: 'success' })
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', { tone: 'error' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="flex items-end gap-3">
        <CategoryIcon category={accountStyle({ kind, color })} size="lg" />
        <div className="flex-1">
          <Field label="Nom" error={errors.name}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Ex. Carte Boursorama" invalid={!!errors.name} />
          </Field>
        </div>
      </div>
      <Field label="Type">
        <Select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
          {ACCOUNT_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </Select>
      </Field>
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

function CategoryForm({ initial, onDone }: { initial: Category | null; onDone: () => void }) {
  const { categories, reload, toast } = useApp()
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? pickColor(categories.map((c) => c.color)))
  const [icon, setIcon] = useState(initial?.icon ?? 'tag')
  const [errors, setErrors] = useState<ValidationErrors<CategoryInput>>({})

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const input: CategoryInput = { name: name.trim(), color, icon, budget: initial?.budget ?? null }
    const errs = validateCategory(input)
    if (categories.some((c) => c.id !== initial?.id && c.name.toLowerCase() === input.name.toLowerCase())) errs.name = 'Cette catégorie existe déjà'
    setErrors(errs)
    if (hasErrors(errs)) return
    try {
      if (initial) await window.api.categories.update(initial.id, input)
      else await window.api.categories.create(input)
      await reload()
      toast(initial ? 'Catégorie modifiée' : 'Catégorie créée', { tone: 'success' })
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', { tone: 'error' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="flex items-end gap-3">
        <CategoryIcon category={{ color, icon }} size="lg" />
        <div className="flex-1">
          <Field label="Nom" error={errors.name}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Ex. Animaux" invalid={!!errors.name} />
          </Field>
        </div>
      </div>

      <div>
        <span className="mb-2 block text-[13px] font-medium text-muted">Couleur</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Couleur ${c}`}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={cx('h-7 w-7 rounded-full transition-transform hover:scale-110', color === c && 'ring-2 ring-offset-2 ring-offset-[var(--surface)]')}
              style={{ backgroundColor: c, ['--tw-ring-color' as string]: c }}
            />
          ))}
        </div>
      </div>

      <div>
        <span className="mb-2 block text-[13px] font-medium text-muted">Icône</span>
        <div className="grid grid-cols-10 gap-1">
          {CATEGORY_ICONS.map((name) => {
            const Icon = ICONS[name]
            return (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={icon === name}
                onClick={() => setIcon(name)}
                className={cx('flex h-9 items-center justify-center rounded-lg transition-colors', icon === name ? 'text-white' : 'text-muted hover:bg-surface-2 hover:text-ink')}
                style={icon === name ? { backgroundColor: color } : undefined}
              >
                <Icon size={16} />
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={onDone}>Annuler</Button>
        <Button type="submit" variant="primary">
          {initial ? 'Enregistrer' : 'Créer'}
        </Button>
      </div>
    </form>
  )
}
