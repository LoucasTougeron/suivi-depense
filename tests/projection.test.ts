import { describe, expect, it } from 'vitest'
import { PEA_CONTRIBUTION_CAP, monthlyRate, projectSavings, type ProjectionParams } from '@shared/projection'

const base: ProjectionParams = {
  account: { initial: 0, monthly: 0, rate: 0 },
  pea: { initial: 0, monthly: 0, rate: 0 },
  years: 10,
  contributionGrowth: 0,
  inflation: 0,
  capPea: true
}

describe('projectSavings', () => {
  it('retourne un point par année, année 0 incluse', () => {
    const pts = projectSavings({ ...base, years: 5 })
    expect(pts.map((p) => p.year)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('sans rendement, le total est la somme des versements', () => {
    const pts = projectSavings({ ...base, account: { initial: 1000_00, monthly: 100_00, rate: 0 }, years: 2 })
    expect(pts[2].total).toBe(1000_00 + 24 * 100_00)
    expect(pts[2].gains).toBe(0)
  })

  it('compose un capital initial au taux annuel', () => {
    const pts = projectSavings({ ...base, pea: { initial: 10_000_00, monthly: 0, rate: 7 }, years: 10 })
    expect(pts[10].pea).toBeCloseTo(10_000_00 * Math.pow(1.07, 10), -1)
  })

  it('le taux mensuel recompose le taux annuel', () => {
    expect(Math.pow(1 + monthlyRate(5), 12)).toBeCloseTo(1.05, 10)
  })

  it('reporte sur le compte les versements PEA au-delà du plafond', () => {
    const pts = projectSavings({ ...base, pea: { initial: 140_000_00, monthly: 1000_00, rate: 0 }, years: 2 })
    expect(pts[2].pea).toBe(PEA_CONTRIBUTION_CAP)
    expect(pts[2].account).toBe(140_000_00 + 24 * 1000_00 - PEA_CONTRIBUTION_CAP)
  })

  it('ignore le plafond si désactivé', () => {
    const pts = projectSavings({ ...base, capPea: false, pea: { initial: 140_000_00, monthly: 1000_00, rate: 0 }, years: 2 })
    expect(pts[2].pea).toBe(164_000_00)
  })

  it('revalorise les versements chaque année', () => {
    const pts = projectSavings({ ...base, account: { initial: 0, monthly: 100_00, rate: 0 }, contributionGrowth: 10, years: 2 })
    expect(pts[2].total).toBe(12 * 100_00 + 12 * 110_00)
  })

  it('exprime le total en euros constants', () => {
    const pts = projectSavings({ ...base, account: { initial: 1000_00, monthly: 0, rate: 0 }, inflation: 2, years: 1 })
    expect(pts[1].real).toBe(Math.round(1000_00 / 1.02))
  })
})
