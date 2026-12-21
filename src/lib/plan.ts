import type { Level } from './types'

export type Focus = 'Full body' | 'Upper' | 'Lower' | 'Push' | 'Pull' | 'Legs'
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export interface PlanDay { day: number; name: string; focus: Focus | 'Rest' }
export interface Split { name: string; focuses: Focus[]; why: string }

/** Days a week overrides the level's usual split when they clash. */
export function chooseSplit(level: Level, days: number): Split {
  const d = Math.min(6, Math.max(2, Math.round(days)))
  if (d <= 3) {
    if (d === 3 && level === 'advanced')
      return { name: 'Push / Pull / Legs', focuses: ['Push', 'Pull', 'Legs'], why: 'Advanced lifters split by movement so each muscle gets heavy work and full recovery.' }
    return {
      name: 'Full body',
      focuses: Array(d).fill('Full body') as Focus[],
      why: `With ${d} days a week, training the whole body each session hits every muscle often enough to grow.`,
    }
  }
  if (d === 4)
    return { name: 'Upper / Lower', focuses: ['Upper', 'Lower', 'Upper', 'Lower'], why: '4 days fits upper/lower: every muscle twice a week with a rest day between similar sessions.' }
  if (d === 5)
    return { name: 'Push / Pull / Legs + Upper / Lower', focuses: ['Push', 'Pull', 'Legs', 'Upper', 'Lower'], why: '5 days: one push, pull and legs session, then an upper and lower to hit everything twice.' }
  return { name: 'Push / Pull / Legs x2', focuses: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs'], why: '6 days: push, pull and legs twice a week, so each muscle gets two sessions.' }
}

/** 0 = Mon ... 6 = Sun. Spread out so hard days are not stacked. */
export function trainingDays(days: number): number[] {
  switch (Math.min(6, Math.max(2, Math.round(days)))) {
    case 2: return [0, 3]
    case 3: return [0, 2, 4]
    case 4: return [0, 1, 3, 4]
    case 5: return [0, 1, 3, 4, 5]
    default: return [0, 1, 2, 3, 4, 5]
  }
}

export function weeklySchedule(level: Level, days: number): { split: Split; week: PlanDay[] } {
  const split = chooseSplit(level, days)
  const slots = trainingDays(days)
  const week: PlanDay[] = DAY_NAMES.map((name, day) => {
    const i = slots.indexOf(day)
    return { day, name, focus: i === -1 ? 'Rest' : split.focuses[i] }
  })
  return { split, week }
}

export const LEVEL_INFO: Record<Level, { label: string; note: string }> = {
  new: { label: 'New', note: 'Machines and simple moves with technique notes. Add weight every session while it moves well.' },
  beginner: { label: 'Beginner', note: 'Add reps first, then weight.' },
  intermediate: { label: 'Intermediate', note: 'More sets per muscle.' },
  advanced: { label: 'Advanced', note: 'One heavy top set plus lighter back-off sets, 4-week blocks ending in a deload.' },
}
