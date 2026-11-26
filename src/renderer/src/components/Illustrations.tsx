/** Illustrations simples en SVG, teintées par la couleur courante (indigo) et les variables du thème. */

const soft = 'var(--surface-2)'
const line = 'var(--border)'

export function WalletIllustration() {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden>
      <ellipse cx="66" cy="88" rx="46" ry="5" fill={soft} />
      <rect x="22" y="22" width="88" height="58" rx="14" fill="var(--surface)" stroke={line} strokeWidth="2" />
      <path d="M22 38h88" stroke={line} strokeWidth="2" />
      <rect x="78" y="46" width="32" height="20" rx="8" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="2" />
      <circle cx="90" cy="56" r="3.5" fill="currentColor" />
      <rect x="34" y="10" width="40" height="20" rx="6" fill="currentColor" fillOpacity=".9" transform="rotate(-8 34 10)" />
      <path d="M40 54h22M40 63h14" stroke={line} strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function ListIllustration() {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden>
      <ellipse cx="66" cy="88" rx="46" ry="5" fill={soft} />
      <rect x="28" y="10" width="76" height="72" rx="14" fill="var(--surface)" stroke={line} strokeWidth="2" />
      {[24, 42, 60].map((y, i) => (
        <g key={y}>
          <rect x="38" y={y} width="12" height="12" rx="4" fill="currentColor" fillOpacity={0.9 - i * 0.3} />
          <path d={`M58 ${y + 6}h${30 - i * 6}`} stroke={line} strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <circle cx="102" cy="72" r="14" fill="var(--surface)" stroke="currentColor" strokeWidth="2.5" />
      <path d="m112 82 8 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function TargetIllustration() {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden>
      <ellipse cx="66" cy="88" rx="46" ry="5" fill={soft} />
      <circle cx="66" cy="46" r="36" fill="var(--surface)" stroke={line} strokeWidth="2" />
      <circle cx="66" cy="46" r="24" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" />
      <circle cx="66" cy="46" r="12" fill="currentColor" fillOpacity=".15" stroke="currentColor" strokeWidth="2" />
      <circle cx="66" cy="46" r="4" fill="currentColor" />
      <path d="M66 46 96 16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M92 12h8v8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CalendarIllustration() {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden>
      <ellipse cx="66" cy="88" rx="46" ry="5" fill={soft} />
      <rect x="26" y="16" width="80" height="66" rx="14" fill="var(--surface)" stroke={line} strokeWidth="2" />
      <path d="M26 34h80" stroke={line} strokeWidth="2" />
      <path d="M46 10v12M86 10v12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2, 3].map((c) =>
        [0, 1].map((r) => (
          <rect key={`${c}${r}`} x={38 + c * 15} y={44 + r * 14} width="9" height="9" rx="3" fill={c === 2 && r === 0 ? 'currentColor' : line} />
        ))
      )}
      <circle cx="100" cy="72" r="13" fill="currentColor" />
      <path d="M95 72a5 5 0 1 0 2-4m-2-2v4h4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ChartIllustration() {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" aria-hidden>
      <ellipse cx="60" cy="74" rx="40" ry="4" fill={soft} />
      {[18, 34, 26, 46, 38].map((h, i) => (
        <rect key={i} x={22 + i * 16} y={62 - h} width="10" height={h} rx="4" fill="currentColor" fillOpacity={0.25 + i * 0.15} />
      ))}
    </svg>
  )
}
