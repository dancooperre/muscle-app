import { HOLIDAYS } from './holidays'

/** The forged badges in public/badges: each has `<file>.svg` and `<file>-locked.svg`. Our own art, see DEMO_CREDITS.md. */
const NICK: Record<string, string> = {
  'first-workout': 'First Spark', 'first-best': 'New Best', 'month-1': 'New Growth', 'months-6': 'Sunrise',
  'workouts-10': 'Shield Up', 'workouts-25': 'Locked In', 'workouts-50': 'On Fire', 'workouts-100': 'Gold Wings', 'workouts-250': 'Heavy Iron', 'workouts-500': 'Inferno', 'workouts-750': 'The Beast',
  'workouts-1000': 'Legend', 'workouts-1500': 'Sky Blade', 'workouts-2000': 'Dragon', 'workouts-3000': 'Supernova',
  'bests-10': 'Climber', 'bests-25': 'Hungry', 'bests-50': 'Unstoppable', 'bests-100': 'Record Hunter', 'gain-50': 'Power Up', 'gain-100': 'Double Iron', 'gain-200': 'Titan',
  'bigday-3': 'Hat Trick', 'bigday-5': 'Storm Day', break: 'Wall Breaker', 'weeks-4': 'Steady', 'weeks-12': 'Iron Routine', 'weeks-26': 'Clockwork', 'weeks-52': 'Unshakable',
  'year-1': 'First Lap', 'years-3': 'Three Peaks', 'years-5': 'Five Star', 'years-10': 'The Crown', 'years-15': 'Warlord', 'years-20': 'Immortal',
}
/** Made with tools/badges-more.py. They have a number and no nickname. */
const MORE = new Set([...[2500, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000].map((n) => `workouts-${n}`), ...[250, 500, 1000].map((n) => `bests-${n}`), ...[104, 156, 208, 260, 312, 364, 416, 468, 520].map((n) => `weeks-${n}`), ...[2, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 25, 30].map((n) => `years-${n}`)])

const PARTY = new Set((Object.keys(HOLIDAYS)).map((id) => `holiday-${id}`))

/** The picture for a badge id such as "workouts:100", "time:12" or "best". Undefined when there is none, and then a plain medal is shown. */
export function artFor(id: string): string | undefined {
  const [kind, x] = id.split(':'), n = Number(x)
  const file = ['bests', 'gain', 'bigday', 'break', 'weeks', 'holiday'].includes(kind) ? id.replace(':', '-') : kind === 'best' ? 'first-best' : kind === 'workouts' ? (n === 1 ? 'first-workout' : `workouts-${n}`) : n === 1 ? 'month-1' : n < 12 ? `months-${n}` : n === 12 ? 'year-1' : `years-${n / 12}`
  return file in NICK || MORE.has(file) || PARTY.has(file) ? file : undefined
}
export const nickFor = (id: string): string | undefined => NICK[artFor(id) ?? '']
export const artUrl = (file: string, locked = false): string => `${import.meta.env.BASE_URL}badges/${file}${locked ? '-locked' : ''}.svg`
