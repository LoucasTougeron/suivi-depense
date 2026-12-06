import { useMemo, useState, type ReactNode } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { CategoryTotal, CumulativePoint, MonthPoint } from '@shared/calc'
import { formatPercent } from '@shared/money'
import type { Cents } from '@shared/types'
import { chartColors } from '@/lib/hooks'
import { formatMonth, formatShortMonth } from '@/lib/format'
import { DEBT_COLOR, SAVING_COLOR, UNCATEGORIZED } from '@/lib/icons'
import { useApp } from '@/lib/store'
import { cx } from './ui'

function TooltipBox({ title, rows }: { title: string; rows: { color: string; label: string; value: string; dashed?: boolean }[] }) {
  return (
    <div className="min-w-[180px] rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs shadow-pop">
      <div className="mb-1.5 font-semibold text-ink">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-2 text-muted">
            <span
              className="inline-block h-0.5 w-3 rounded"
              style={r.dashed ? { borderTop: `2px dashed ${r.color}`, height: 0 } : { backgroundColor: r.color, height: 8, width: 8, borderRadius: 3 }}
            />
            {r.label}
          </span>
          <span className="num font-semibold text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  )
}

export function LegendItem({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted">
      {dashed ? (
        <span className="inline-block w-4" style={{ borderTop: `2px dashed ${color}` }} />
      ) : (
        <span className="inline-block h-2 w-2 rounded-[3px]" style={{ backgroundColor: color }} />
      )}
      {label}
    </span>
  )
}

/** Donut des dépenses par catégorie + légende chiffrée (sert aussi de vue tableau). */
export function CategoryDonut({ data, total }: { data: CategoryTotal[]; total: Cents }) {
  const { categoryById, money, resolvedTheme } = useApp()
  const colors = chartColors(resolvedTheme)
  const [active, setActive] = useState<number | null>(null)

  // Au-delà de 8 catégories, on regroupe le reste dans « Autres ».
  const rows = useMemo(() => {
    const mapped = data.map((d) => {
      const c = d.categoryId !== null ? categoryById.get(d.categoryId) : undefined
      return { key: String(d.categoryId), name: c?.name ?? UNCATEGORIZED.name, color: c?.color ?? UNCATEGORIZED.color, total: d.total, share: d.share }
    })
    if (mapped.length <= 8) return mapped
    const rest = mapped.slice(7)
    return [
      ...mapped.slice(0, 7),
      { key: 'rest', name: `Autres (${rest.length})`, color: '#94a3b8', total: rest.reduce((s, r) => s + r.total, 0), share: rest.reduce((s, r) => s + r.share, 0) }
    ]
  }, [data, categoryById])

  const focused = active !== null ? rows[active] : null

  return (
    <div className="flex items-center gap-5 px-5 pt-3 pb-5">
      <div className="relative h-[184px] w-[184px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows.map((r) => ({ ...r, fill: r.color }))}
              dataKey="total"
              nameKey="name"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={rows.length > 1 ? 1.5 : 0}
              cornerRadius={4}
              stroke={colors.surface}
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              animationDuration={700}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted">{focused ? focused.name : 'Total'}</span>
          <span className="num text-lg font-semibold tracking-tight">{money(focused ? focused.total : total)}</span>
          {focused && <span className="num text-xs text-muted">{formatPercent(focused.share * 100, false)}</span>}
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-0.5">
        {rows.map((r, i) => (
          <li
            key={r.key}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className={cx('flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] transition-colors', active === i && 'bg-surface-2')}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ backgroundColor: r.color }} />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span className="num w-11 shrink-0 text-right text-xs text-muted">{formatPercent(r.share * 100, false)}</span>
            <span className="num shrink-0 text-right font-medium">{money(r.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Barres dépenses / revenus sur 12 mois. */
export function MonthlyBars({ data, selected, onSelect }: { data: MonthPoint[]; selected: string; onSelect: (m: string) => void }) {
  const { money, resolvedTheme } = useApp()
  const c = chartColors(resolvedTheme)
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis
          dataKey="month"
          tickFormatter={formatShortMonth}
          tickLine={false}
          axisLine={false}
          tick={({ x, y, payload }) => (
            <text x={x} y={Number(y) + 14} textAnchor="middle" fontSize={11} fill={payload.value === selected ? c.expense : c.axis} fontWeight={payload.value === selected ? 600 : 400}>
              {formatShortMonth(payload.value)}
            </text>
          )}
        />
        <YAxis tickFormatter={(v: number) => money(v, { compact: true })} tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: c.axis }} />
        <Tooltip
          cursor={{ fill: c.cursor, radius: 8 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const p = payload[0].payload as MonthPoint
            return (
              <TooltipBox
                title={formatMonth(p.month)}
                rows={[
                  { color: c.expense, label: 'Dépenses', value: money(p.expenses) },
                  { color: c.income, label: 'Revenus', value: money(p.income) },
                  { color: 'transparent', label: 'Solde', value: money(p.balance, { signed: true }) }
                ]}
              />
            )
          }}
        />
        <Bar
          dataKey="expenses"
          name="Dépenses"
          fill={c.expense}
          radius={[4, 4, 0, 0]}
          maxBarSize={14}
          animationDuration={700}
          onClick={(d) => onSelect((d as unknown as MonthPoint).month)}
          className="cursor-pointer"
        />
        <Bar
          dataKey="income"
          name="Revenus"
          fill={c.income}
          radius={[4, 4, 0, 0]}
          maxBarSize={14}
          animationDuration={700}
          onClick={(d) => onSelect((d as unknown as MonthPoint).month)}
          className="cursor-pointer"
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Courbe des dépenses cumulées du mois, comparée au mois précédent. */
export function CumulativeChart({ data, monthLabel, prevLabel }: { data: CumulativePoint[]; monthLabel: string; prevLabel: string }) {
  const { money, resolvedTheme } = useApp()
  const c = chartColors(resolvedTheme)
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="cumul" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.expense} stopOpacity={0.22} />
            <stop offset="100%" stopColor={c.expense} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: c.axis }} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tickFormatter={(v: number) => money(v, { compact: true })} tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: c.axis }} />
        <Tooltip
          cursor={{ stroke: c.axis, strokeWidth: 1, strokeDasharray: '3 3' }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            const p = payload[0].payload as CumulativePoint
            const rows: { color: string; label: string; value: string; dashed?: boolean }[] = []
            if (p.current !== null) rows.push({ color: c.expense, label: monthLabel, value: money(p.current) })
            if (p.previous !== null) rows.push({ color: c.previous, label: prevLabel, value: money(p.previous), dashed: true })
            return <TooltipBox title={`Jour ${label}`} rows={rows} />
          }}
        />
        <Line type="monotone" dataKey="previous" stroke={c.previous} strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={false} isAnimationActive={false} />
        <Area
          type="monotone"
          dataKey="current"
          stroke={c.expense}
          strokeWidth={2}
          fill="url(#cumul)"
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: c.surface }}
          connectNulls={false}
          animationDuration={800}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Année mois par mois : revenus d'un côté, dépenses + crédits + épargne empilés de l'autre. */
export function YearBars({ data, onSelect, showSavings, showDebts }: { data: MonthPoint[]; onSelect: (m: string) => void; showSavings: boolean; showDebts: boolean }) {
  const { money, resolvedTheme } = useApp()
  const c = chartColors(resolvedTheme)
  const pick = (d: unknown): void => onSelect((d as MonthPoint).month)
  // Un mois où l'on a retiré plus qu'épargné n'a pas de barre d'épargne (le détail reste dans l'infobulle).
  const rows = data.map((p) => ({ ...p, saved: Math.max(0, p.savings) }))
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows} barGap={3} barCategoryGap="24%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="month" tickFormatter={formatShortMonth} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: c.axis }} />
        <YAxis tickFormatter={(v: number) => money(v, { compact: true })} tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: c.axis }} />
        <Tooltip
          cursor={{ fill: c.cursor, radius: 8 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const p = payload[0].payload as MonthPoint
            return (
              <TooltipBox
                title={formatMonth(p.month)}
                rows={[
                  { color: c.income, label: 'Revenus', value: money(p.income) },
                  { color: c.expense, label: 'Dépenses', value: money(p.expenses) },
                  ...(showDebts ? [{ color: DEBT_COLOR, label: 'Crédits', value: money(p.debts) }] : []),
                  ...(showSavings ? [{ color: SAVING_COLOR, label: 'Épargne', value: money(p.savings, { signed: true }) }] : []),
                  { color: 'transparent', label: 'Reste', value: money(p.balance, { signed: true }) }
                ]}
              />
            )
          }}
        />
        <Bar dataKey="income" name="Revenus" fill={c.income} radius={[4, 4, 0, 0]} maxBarSize={16} animationDuration={700} onClick={pick} className="cursor-pointer" />
        <Bar dataKey="expenses" name="Dépenses" stackId="out" fill={c.expense} stroke={c.surface} strokeWidth={1} maxBarSize={16} animationDuration={700} onClick={pick} className="cursor-pointer" />
        {showDebts && <Bar dataKey="debts" name="Crédits" stackId="out" fill={DEBT_COLOR} stroke={c.surface} strokeWidth={1} maxBarSize={16} animationDuration={700} onClick={pick} className="cursor-pointer" />}
        {showSavings && <Bar dataKey="saved" name="Épargne" stackId="out" fill={SAVING_COLOR} stroke={c.surface} strokeWidth={1} maxBarSize={16} animationDuration={700} onClick={pick} className="cursor-pointer" />}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Évolution du solde total de l'épargne, fin de mois par fin de mois. */
export function SavingsArea({ data }: { data: { month: string; total: Cents }[] }) {
  const { money, resolvedTheme } = useApp()
  const c = chartColors(resolvedTheme)
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="savings-total" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SAVING_COLOR} stopOpacity={0.25} />
            <stop offset="100%" stopColor={SAVING_COLOR} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="month" tickFormatter={formatShortMonth} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: c.axis }} />
        <YAxis tickFormatter={(v: number) => money(v, { compact: true })} tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: c.axis }} />
        <Tooltip
          cursor={{ stroke: c.axis, strokeWidth: 1, strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const p = payload[0].payload as { month: string; total: Cents }
            return <TooltipBox title={formatMonth(p.month)} rows={[{ color: SAVING_COLOR, label: 'Épargne totale', value: money(p.total) }]} />
          }}
        />
        <Area type="monotone" dataKey="total" stroke={SAVING_COLOR} strokeWidth={2} fill="url(#savings-total)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: c.surface }} animationDuration={800} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function ChartLegend({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-4">{children}</div>
}
