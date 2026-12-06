import { Landmark, LineChart, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monthlyHistory } from '@shared/calc'
import { addMonths, currentMonth } from '@shared/dates'
import { centsToInput, parseAmount } from '@shared/money'
import { PEA_CONTRIBUTION_CAP, projectSavings, type ProjectionParams, type ProjectionPoint } from '@shared/projection'
import { ChartLegend, LegendItem } from '@/components/Charts'
import { PageHeader } from '@/components/Shell'
import { Card, CardHeader, Field, Input, Toggle, cx } from '@/components/ui'
import { chartColors, useCountUp } from '@/lib/hooks'
import { useApp } from '@/lib/store'

/** Valeurs saisies, gardées telles quelles (chaînes) et mémorisées entre deux ouvertures. */
interface FormValues {
  accountInitial: string
  accountMonthly: string
  accountRate: string
  peaInitial: string
  peaMonthly: string
  peaRate: string
  years: number
  contributionGrowth: string
  inflation: string
  capPea: boolean
}

const STORAGE_KEY = 'projection.v1'

const DEFAULTS: FormValues = {
  accountInitial: '5 000',
  accountMonthly: '200',
  accountRate: '1,5',
  peaInitial: '2 000',
  peaMonthly: '200',
  peaRate: '7',
  years: 15,
  contributionGrowth: '0',
  inflation: '2',
  capPea: true
}

function loadValues(): FormValues {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<FormValues>) }
  } catch {
    /* valeurs par défaut */
  }
  return DEFAULTS
}

const amount = (s: string): number | null => (s.trim() === '' ? 0 : parseAmount(s))
const percent = (s: string): number | null => {
  const t = s.trim().replace(',', '.').replace('%', '')
  if (t === '') return 0
  const n = Number(t)
  return Number.isFinite(n) && n > -100 && n <= 100 ? n : null
}

export function ProjectionPage() {
  const { transactions, money, resolvedTheme } = useApp()
  const c = chartColors(resolvedTheme)
  const colors = { account: c.expense, pea: c.income, contributed: c.previous }

  const [v, setV] = useState<FormValues>(loadValues)
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]): void => setV((prev) => ({ ...prev, [key]: value }))

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v))
  }, [v])

  const parsed = {
    accountInitial: amount(v.accountInitial),
    accountMonthly: amount(v.accountMonthly),
    accountRate: percent(v.accountRate),
    peaInitial: amount(v.peaInitial),
    peaMonthly: amount(v.peaMonthly),
    peaRate: percent(v.peaRate),
    contributionGrowth: percent(v.contributionGrowth),
    inflation: percent(v.inflation)
  }
  const valid = Object.values(parsed).every((x) => x !== null)

  // Pendant qu'un champ est invalide (saisie en cours), on garde la dernière projection valide affichée.
  const lastValid = useRef<ProjectionParams | null>(null)
  if (valid) {
    lastValid.current = {
      account: { initial: parsed.accountInitial!, monthly: parsed.accountMonthly!, rate: parsed.accountRate! },
      pea: { initial: parsed.peaInitial!, monthly: parsed.peaMonthly!, rate: parsed.peaRate! },
      years: v.years,
      contributionGrowth: parsed.contributionGrowth!,
      inflation: parsed.inflation!,
      capPea: v.capPea
    }
  }
  const params = lastValid.current
  const paramsKey = JSON.stringify(params)
  const points = useMemo(() => (params ? projectSavings(params) : []), [paramsKey]) // dépend du contenu, pas de l'identité
  const last = points[points.length - 1]

  // Épargne mensuelle moyenne sur les 12 derniers mois complets ayant des transactions.
  const avgSavings = useMemo(() => {
    const history = monthlyHistory(transactions, addMonths(currentMonth(), -1), 12).filter((p) => p.income > 0 || p.expenses > 0)
    if (history.length === 0) return null
    return Math.round(history.reduce((s, p) => s + p.balance, 0) / history.length)
  }, [transactions])

  const capReachedYear = params?.capPea ? points.find((p) => p.peaContributed >= PEA_CONTRIBUTION_CAP)?.year : undefined

  return (
    <>
      <PageHeader title="Projection" subtitle="Estimation de l’évolution de votre épargne sur plusieurs années" />

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-4 space-y-4">
          <Card className="px-5 py-5">
            <SectionTitle icon={<Landmark size={15} />} color={colors.account} title="Compte" />
            <div className="space-y-3.5">
              <Field label="Solde actuel" error={parsed.accountInitial === null ? 'Montant invalide' : undefined}>
                <MoneyInput value={v.accountInitial} onChange={(s) => set('accountInitial', s)} invalid={parsed.accountInitial === null} />
              </Field>
              <Field label="Versement mensuel" error={parsed.accountMonthly === null ? 'Montant invalide' : undefined}>
                <MoneyInput value={v.accountMonthly} onChange={(s) => set('accountMonthly', s)} invalid={parsed.accountMonthly === null} suffix="/ mois" />
              </Field>
              <Field label="Rendement annuel" hint="Livret A, LDDS, compte rémunéré…" error={parsed.accountRate === null ? 'Pourcentage invalide' : undefined}>
                <PercentInput value={v.accountRate} onChange={(s) => set('accountRate', s)} invalid={parsed.accountRate === null} />
              </Field>
            </div>
          </Card>

          <Card className="px-5 py-5">
            <SectionTitle icon={<LineChart size={15} />} color={colors.pea} title="PEA" />
            <div className="space-y-3.5">
              <Field label="Valeur actuelle" error={parsed.peaInitial === null ? 'Montant invalide' : undefined}>
                <MoneyInput value={v.peaInitial} onChange={(s) => set('peaInitial', s)} invalid={parsed.peaInitial === null} />
              </Field>
              <Field label="Versement mensuel" error={parsed.peaMonthly === null ? 'Montant invalide' : undefined}>
                <MoneyInput value={v.peaMonthly} onChange={(s) => set('peaMonthly', s)} invalid={parsed.peaMonthly === null} suffix="/ mois" />
              </Field>
              <Field label="Rendement annuel moyen" hint="Historiquement ~7 % pour un ETF monde (non garanti)" error={parsed.peaRate === null ? 'Pourcentage invalide' : undefined}>
                <PercentInput value={v.peaRate} onChange={(s) => set('peaRate', s)} invalid={parsed.peaRate === null} />
              </Field>
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <div className="text-[13px] font-medium">Plafond de 150 000 €</div>
                  <div className="text-xs text-faint">Le surplus de versements va sur le compte</div>
                </div>
                <Toggle checked={v.capPea} onChange={(b) => set('capPea', b)} label="Appliquer le plafond PEA" />
              </div>
            </div>
          </Card>

          <Card className="px-5 py-5">
            <h2 className="mb-4 text-[15px] font-semibold tracking-tight">Hypothèses</h2>
            <div className="space-y-3.5">
              <div>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-[13px] font-medium text-muted">Durée</span>
                  <span className="num text-sm font-semibold">{v.years} an{v.years > 1 ? 's' : ''}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={40}
                  value={v.years}
                  onChange={(e) => set('years', Number(e.target.value))}
                  aria-label="Durée en années"
                  className="w-full cursor-pointer accent-indigo-600"
                />
              </div>
              <Field label="Hausse annuelle des versements" error={parsed.contributionGrowth === null ? 'Pourcentage invalide' : undefined}>
                <PercentInput value={v.contributionGrowth} onChange={(s) => set('contributionGrowth', s)} invalid={parsed.contributionGrowth === null} />
              </Field>
              <Field label="Inflation" hint="Sert à exprimer le résultat en euros d’aujourd’hui" error={parsed.inflation === null ? 'Pourcentage invalide' : undefined}>
                <PercentInput value={v.inflation} onChange={(s) => set('inflation', s)} invalid={parsed.inflation === null} />
              </Field>
            </div>
          </Card>

          {avgSavings !== null && avgSavings > 0 && (
            <Card className="px-5 py-4">
              <div className="flex items-start gap-3">
                <Sparkles size={16} className="mt-0.5 shrink-0 text-indigo-500" />
                <div className="text-[13px] text-muted">
                  Vous épargnez en moyenne <span className="num font-semibold text-ink">{money(avgSavings)}</span> par mois sur vos 12 derniers mois.
                  <div className="mt-2 flex gap-2">
                    <SmallLink onClick={() => setV((p) => ({ ...p, accountMonthly: '0', peaMonthly: centsToInput(avgSavings) }))}>Tout sur le PEA</SmallLink>
                    <SmallLink
                      onClick={() => {
                        const half = Math.round(avgSavings / 2)
                        setV((p) => ({ ...p, accountMonthly: centsToInput(avgSavings - half), peaMonthly: centsToInput(half) }))
                      }}
                    >
                      Répartir 50/50
                    </SmallLink>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        <div className="col-span-8 space-y-4">
          {last && (
            <>
              <div className="grid grid-cols-3 gap-4">
                <Stat label={`Total dans ${last.year} an${last.year > 1 ? 's' : ''}`} value={last.total} highlight sub={`soit ${money(last.real)} d’aujourd’hui`} />
                <Stat label="Total versé" value={last.contributed} sub="soldes de départ inclus" />
                <Stat label="Intérêts et plus-values" value={last.gains} signed sub={last.total > 0 ? `${Math.round((last.gains / last.total) * 100)} % du total` : undefined} />
              </div>

              <Card>
                <CardHeader
                  title="Évolution"
                  subtitle={!valid ? 'Corrigez les champs en rouge pour mettre à jour la projection' : 'Valeur estimée en fin d’année'}
                  right={
                    <ChartLegend>
                      <LegendItem color={colors.account} label="Compte" />
                      <LegendItem color={colors.pea} label="PEA" />
                      <LegendItem color={colors.contributed} label="Versé" dashed />
                    </ChartLegend>
                  }
                />
                <div className={cx('px-3 pt-4 pb-4 transition-opacity', !valid && 'opacity-50')}>
                  <ProjectionChart data={points} colors={colors} />
                </div>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader
                  title="Détail par année"
                  subtitle={capReachedYear !== undefined ? `Plafond du PEA atteint en année ${capReachedYear}` : undefined}
                />
                <div className="mt-3 max-h-[420px] overflow-y-auto">
                  <table className="w-full text-[13px]">
                    <thead className="sticky top-0 bg-surface text-xs text-faint">
                      <tr className="border-b border-line">
                        <th className="px-6 py-2 text-left font-medium">Année</th>
                        <th className="px-3 py-2 text-right font-medium">Compte</th>
                        <th className="px-3 py-2 text-right font-medium">PEA</th>
                        <th className="px-3 py-2 text-right font-medium">Total</th>
                        <th className="px-3 py-2 text-right font-medium">Versé</th>
                        <th className="px-6 py-2 text-right font-medium">Gains</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {points.map((p) => (
                        <tr key={p.year} className="num hover:bg-surface-2/60">
                          <td className="px-6 py-2 text-muted">{p.year === 0 ? 'Aujourd’hui' : `${new Date().getFullYear() + p.year}`}</td>
                          <td className="px-3 py-2 text-right">{money(p.account)}</td>
                          <td className="px-3 py-2 text-right">{money(p.pea)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{money(p.total)}</td>
                          <td className="px-3 py-2 text-right text-muted">{money(p.contributed)}</td>
                          <td className={cx('px-6 py-2 text-right', p.gains > 0 ? 'text-emerald-600 dark:text-emerald-400' : p.gains < 0 ? 'text-rose-500' : 'text-muted')}>
                            {money(p.gains, { signed: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <p className="px-1 text-xs leading-relaxed text-faint">
                Estimation indicative : intérêts composés chaque mois, versements en fin de mois, rendements constants et avant impôts et prélèvements sociaux. Les
                marchés actions peuvent baisser ; le rendement réel d’un PEA varie fortement d’une année à l’autre.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function SectionTitle({ icon, color, title }: { icon: ReactNode; color: string; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white" style={{ backgroundColor: color }}>
        {icon}
      </span>
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
    </div>
  )
}

function SmallLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400">
      {children}
    </button>
  )
}

function SuffixedInput({ value, onChange, invalid, suffix }: { value: string; onChange: (s: string) => void; invalid: boolean; suffix: string }) {
  return (
    <div className="relative">
      <Input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid} className="num w-full pr-16" />
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] text-faint">{suffix}</span>
    </div>
  )
}

function MoneyInput(props: { value: string; onChange: (s: string) => void; invalid: boolean; suffix?: string }) {
  const { settings } = useApp()
  const symbol = settings.currency === 'EUR' ? '€' : settings.currency
  return <SuffixedInput {...props} suffix={props.suffix ? `${symbol} ${props.suffix}` : symbol} />
}

function PercentInput(props: { value: string; onChange: (s: string) => void; invalid: boolean }) {
  return <SuffixedInput {...props} suffix="% / an" />
}

function Stat({ label, value, sub, signed, highlight }: { label: string; value: number; sub?: string; signed?: boolean; highlight?: boolean }) {
  const { money } = useApp()
  const animated = useCountUp(value)
  return (
    <Card className={cx('px-5 py-4', highlight && 'ring-1 ring-indigo-500/30')}>
      <div className="text-[13px] font-medium text-muted">{label}</div>
      <div className={cx('num mt-1 text-[22px] font-semibold tracking-tight', highlight && 'text-indigo-600 dark:text-indigo-400')}>{money(animated, { signed })}</div>
      {sub && <div className="num mt-0.5 text-xs text-faint">{sub}</div>}
    </Card>
  )
}

function ProjectionChart({ data, colors }: { data: ProjectionPoint[]; colors: { account: string; pea: string; contributed: string } }) {
  const { money, resolvedTheme } = useApp()
  const c = chartColors(resolvedTheme)
  const year0 = new Date().getFullYear()
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="proj-account" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.account} stopOpacity={0.35} />
            <stop offset="100%" stopColor={colors.account} stopOpacity={0.08} />
          </linearGradient>
          <linearGradient id="proj-pea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.pea} stopOpacity={0.35} />
            <stop offset="100%" stopColor={colors.pea} stopOpacity={0.08} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis
          dataKey="year"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: c.axis }}
          tickFormatter={(y: number) => String(year0 + y)}
          interval="preserveStartEnd"
          minTickGap={28}
        />
        <YAxis tickFormatter={(n: number) => money(n, { compact: true })} tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: c.axis }} />
        <Tooltip
          cursor={{ stroke: c.axis, strokeWidth: 1, strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const p = payload[0].payload as ProjectionPoint
            return (
              <div className="min-w-[200px] rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs shadow-pop">
                <div className="mb-1.5 font-semibold text-ink">{p.year === 0 ? 'Aujourd’hui' : `${year0 + p.year} · année ${p.year}`}</div>
                <TooltipRow color={colors.pea} label="PEA" value={money(p.pea)} />
                <TooltipRow color={colors.account} label="Compte" value={money(p.account)} />
                <div className="my-1.5 border-t border-line" />
                <TooltipRow label="Total" value={money(p.total)} strong />
                <TooltipRow label="Versé" value={money(p.contributed)} />
                <TooltipRow label="Gains" value={money(p.gains, { signed: true })} />
              </div>
            )
          }}
        />
        <Area type="monotone" dataKey="account" stackId="1" stroke={colors.account} strokeWidth={2} fill="url(#proj-account)" animationDuration={700} />
        <Area type="monotone" dataKey="pea" stackId="1" stroke={colors.pea} strokeWidth={2} fill="url(#proj-pea)" animationDuration={700} />
        <Line type="monotone" dataKey="contributed" stroke={colors.contributed} strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function TooltipRow({ color, label, value, strong }: { color?: string; label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="flex items-center gap-2 text-muted">
        {color && <span className="inline-block h-2 w-2 rounded-[3px]" style={{ backgroundColor: color }} />}
        {label}
      </span>
      <span className={cx('num text-ink', strong ? 'font-semibold' : 'font-medium')}>{value}</span>
    </div>
  )
}
