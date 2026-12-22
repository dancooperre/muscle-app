import type { GearId, Need } from '../data/gear'
import { hasGear } from './equipment'

/** Cardio for the fat-loss goal: easy zone 2 sessions, and one optional short interval session. */
export type CardioKind = 'zone2' | 'intervals'

export interface CardioSession {
  kind: CardioKind
  title: string
  mins: number
  options: string[]
  how: string
}

export interface CardioOptions { gentle: boolean; week: number; /** what the person said they have. Nothing here means no equipment. */ gear?: readonly GearId[] }

export interface CardioChoice { name: string; needs: Need[]; kinds: CardioKind[]; /** easy on the joints */ gentle: boolean }
/** Every kind of cardio we can suggest, best first. The ones that need nothing always work. */
export const CARDIO: CardioChoice[] = [
  { name: 'Incline treadmill walk', needs: ['treadmill'], kinds: ['zone2', 'intervals'], gentle: false },
  { name: 'Exercise bike', needs: ['bike'], kinds: ['zone2', 'intervals'], gentle: true },
  { name: 'Rowing machine', needs: ['rower'], kinds: ['zone2', 'intervals'], gentle: false },
  { name: 'Elliptical', needs: ['elliptical'], kinds: ['zone2', 'intervals'], gentle: true },
  { name: 'Treadmill walk', needs: ['treadmill'], kinds: ['zone2'], gentle: true },
  { name: 'Swimming', needs: ['pool'], kinds: ['zone2'], gentle: true },
  { name: 'Bike ride outside', needs: ['outdoor-bike'], kinds: ['zone2'], gentle: true },
  { name: 'Stair climber', needs: ['stairs'], kinds: ['zone2', 'intervals'], gentle: false },
  { name: 'Jump rope', needs: ['rope'], kinds: ['intervals'], gentle: false },
  { name: 'Brisk walk', needs: [], kinds: ['zone2'], gentle: true },
  { name: 'Fast walk up a hill', needs: [], kinds: ['intervals'], gentle: true },
  { name: 'Fast march on the spot', needs: [], kinds: ['intervals'], gentle: true },
]
/** Up to 3 choices the person can really do. Someone who starts gently always sees walking first. */
export function cardioOptions(kind: CardioKind, o: Pick<CardioOptions, 'gentle' | 'gear'>): string[] {
  const list = CARDIO.filter((c) => c.kinds.includes(kind) && (!o.gentle || c.gentle) && hasGear(o.gear ?? [], c.needs))
  const free = list.filter((c) => !c.needs.length), geared = list.filter((c) => c.needs.length)
  return (o.gentle ? [...free, ...geared] : geared.length ? [...geared.slice(0, 2), ...free] : free).slice(0, 3).map((c) => c.name)
}

/** 30 minutes at first, plus 5 minutes every 3 weeks, up to 45. */
export function zone2Mins(week: number): number {
  return Math.min(45, 30 + 5 * Math.floor(Math.max(0, week - 1) / 3))
}

export function cardioSession(kind: CardioKind, o: CardioOptions): CardioSession {
  if (kind === 'intervals') {
    return {
      kind, title: 'Short intervals', mins: 20,
      options: cardioOptions(kind, o),
      how: '5 minutes easy, then 6 rounds of 30 seconds hard and 90 seconds easy, then 5 minutes easy. Hard means breathing heavily, but not an all-out sprint.',
    }
  }
  return {
    kind, title: 'Zone 2 cardio', mins: zone2Mins(o.week),
    options: cardioOptions(kind, o),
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

/** Cardio days in a normal fat-loss week: 3 with intervals once someone is past the New level, otherwise 2, plus what the weekly check changed. */
export const cardioDays = (p: { level: string; daysPerWeek: number }, adj = 0): number => Math.max(0, Math.min(7 - p.daysPerWeek, p.level === 'new' ? 2 : 3) + adj)
