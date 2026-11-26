import { useEffect, useRef, useState } from 'react'

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3)

/** Anime une valeur numérique de l'ancienne vers la nouvelle (compteur qui s'incrémente). */
export function useCountUp(target: number, duration = 650): number {
  const [value, setValue] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      from.current = target
      return
    }
    const start = performance.now()
    const origin = from.current
    let frame = 0
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / duration)
      const v = origin + (target - origin) * easeOutCubic(t)
      setValue(v)
      from.current = v
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return Math.round(value)
}

/** Passe à true après le premier rendu : permet d'animer une largeur de 0 à sa valeur. */
export function useMounted(delay = 30): boolean {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), delay)
    return () => window.clearTimeout(id)
  }, [delay])
  return mounted
}

/** Couleurs des graphiques selon le thème (Recharts ne lit pas les variables CSS dans ses attributs). */
export function chartColors(theme: 'light' | 'dark') {
  return theme === 'dark'
    ? { grid: '#2a2d35', axis: '#8b8b96', expense: '#818cf8', income: '#34d399', previous: '#5b5f6b', surface: '#181a20', cursor: '#ffffff0f' }
    : { grid: '#eeeef0', axis: '#8a8a94', expense: '#6366f1', income: '#10b981', previous: '#c4c4cc', surface: '#ffffff', cursor: '#0000000a' }
}
