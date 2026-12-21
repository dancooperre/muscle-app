/** Cardio for the fat-loss goal: easy zone 2 sessions, and one optional short interval session. */
export type CardioKind = 'zone2' | 'intervals'

export interface CardioSession {
  kind: CardioKind
  title: string
  mins: number
  options: string[]
  how: string
}

export interface CardioOptions { gentle: boolean; week: number }

/** 30 minutes at first, plus 5 minutes every 3 weeks, up to 45. */
export function zone2Mins(week: number): number {
  return Math.min(45, 30 + 5 * Math.floor(Math.max(0, week - 1) / 3))
}

export function cardioSession(kind: CardioKind, o: CardioOptions): CardioSession {
  if (kind === 'intervals') {
    return {
      kind, title: 'Short intervals', mins: 20,
      options: ['Bike', 'Rowing machine', 'Incline walk'],
      how: '5 minutes easy, then 6 rounds of 30 seconds hard and 90 seconds easy, then 5 minutes easy. Hard means breathing heavily, but not an all-out sprint.',
    }
  }
  return {
    kind, title: 'Zone 2 cardio', mins: zone2Mins(o.week),
    options: o.gentle ? ['Brisk walk', 'Cycling', 'Swimming'] : ['Incline walk', 'Bike', 'Rowing machine'],
    how: 'An easy pace where you can still talk in full sentences. If you can sing, go a little faster. If you cannot talk, slow down.',
  }
}

/** Where cardio goes: rest days that are not sport days, spread across the week. */
export function placeCardio(free: number[], o: { intervals: boolean }): { day: number; kind: CardioKind }[] {
  const days = [...free].sort((a, b) => a - b)
  const want = Math.min(days.length, o.intervals ? 3 : 2)
  if (want === 0) return []
  // spread: pick evenly through the free days
  const picks: number[] = []
  for (let i = 0; i < want; i++) picks.push(days[Math.floor(((i + 0.5) * days.length) / want)])
  const uniq = [...new Set(picks)]
  return uniq.map((day, i) => ({ day, kind: o.intervals && uniq.length === 3 && i === uniq.length - 1 ? ('intervals' as const) : ('zone2' as const) }))
}
