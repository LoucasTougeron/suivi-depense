import type { Cents } from './types'

/** Plafond légal des versements sur un PEA classique. */
export const PEA_CONTRIBUTION_CAP: Cents = 150_000_00

export interface AccountParams {
  /** Solde de départ. */
  initial: Cents
  /** Versement mensuel. */
  monthly: Cents
  /** Rendement annuel en % (ex. 3 pour 3 %). */
  rate: number
}

export interface ProjectionParams {
  account: AccountParams
  pea: AccountParams
  years: number
  /** Revalorisation annuelle des versements mensuels, en %. */
  contributionGrowth: number
  /** Inflation annuelle en %, pour exprimer le total en euros d'aujourd'hui. */
  inflation: number
  /** Si vrai, les versements PEA au-delà du plafond partent sur le compte. */
  capPea: boolean
}

export interface ProjectionPoint {
  year: number
  account: Cents
  pea: Cents
  total: Cents
  /** Total des sommes versées (soldes initiaux inclus). */
  contributed: Cents
  /** Gains cumulés (total - versé). */
  gains: Cents
  /** Total exprimé en euros d'aujourd'hui. */
  real: Cents
  /** Versements cumulés sur le PEA (pour le plafond). */
  peaContributed: Cents
}

/** Taux mensuel équivalent à un taux annuel composé. */
export function monthlyRate(annualPercent: number): number {
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1
}

/**
 * Projette l'évolution d'un compte et d'un PEA mois par mois (intérêts composés mensuellement,
 * versements en fin de mois). Retourne un point par année, l'année 0 étant la situation de départ.
 */
export function projectSavings(p: ProjectionParams): ProjectionPoint[] {
  const years = Math.max(0, Math.floor(p.years))
  const ra = monthlyRate(p.account.rate)
  const rp = monthlyRate(p.pea.rate)
  const growth = 1 + p.contributionGrowth / 100
  const deflator = 1 + p.inflation / 100

  let account = p.account.initial
  let pea = p.pea.initial
  let contributed = account + pea
  let peaContributed = Math.max(0, pea)

  const point = (year: number): ProjectionPoint => {
    const total = account + pea
    return {
      year,
      account: Math.round(account),
      pea: Math.round(pea),
      total: Math.round(total),
      contributed: Math.round(contributed),
      gains: Math.round(total - contributed),
      real: Math.round(total / Math.pow(deflator, year)),
      peaContributed: Math.round(peaContributed)
    }
  }

  const points: ProjectionPoint[] = [point(0)]
  for (let year = 1; year <= years; year++) {
    const factor = Math.pow(growth, year - 1)
    const monthlyAccount = p.account.monthly * factor
    const monthlyPea = p.pea.monthly * factor
    for (let m = 0; m < 12; m++) {
      account *= 1 + ra
      pea *= 1 + rp

      let toPea = monthlyPea
      let toAccount = monthlyAccount
      if (p.capPea && toPea > 0) {
        const room = Math.max(0, PEA_CONTRIBUTION_CAP - peaContributed)
        const overflow = Math.max(0, toPea - room)
        toPea -= overflow
        toAccount += overflow
      }
      pea += toPea
      account += toAccount
      peaContributed += toPea
      contributed += toPea + toAccount
    }
    points.push(point(year))
  }
  return points
}
