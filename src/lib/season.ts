import type { SourceKey } from '../data/seasonsources'
import { drillsFor, type Drill } from '../data/drills'
import { STAMINA, type Need } from '../data/sports'
import { safeFor, safeLines } from './allergens'
import { careExtras, eatEnough, inWordsOf } from './bodycare'
import { kickExtras } from './kicking'
import { bmiOf } from './plans'
import { positionOf, type SportPick } from './sportplan'
import type { Profile, Units } from './types'

/**
 * In season or off season (Dan, December 23, 2026). The season changes what is in a workout and what they do next to it.
 * It never changes the days: those only follow the person. They say when a season starts or ends, and the app asks before it switches.
 */
export type Season = 'off' | 'in'
/** `pre`: off season, with the first game less than 6 weeks away. */
export type Phase = 'off' | 'pre' | 'in'
export const PRE_DAYS = 42
export const PHASE: Record<Phase, { label: string; short: string; aim: string }> = {
  off: { label: 'Off season', short: 'Get bigger and stronger', aim: 'More lifting and more food, with less running. This is the time to build.' },
  pre: { label: 'Getting ready', short: 'Turn strength into speed', aim: 'Your season is close. You keep lifting, and running, sprints and jumps go up step by step.' },
  in: { label: 'In season', short: 'Run, recover and stay strong', aim: 'Running and stamina come first. Short workouts keep the strength you built.' },
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 864e5
export const isDay = (v: unknown): v is string => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
/** Whole days from a to b. */
export const daysTo = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS)
export const plusDays = (d: string, n: number): string => new Date(Date.parse(d) + n * DAY_MS).toISOString().slice(0, 10)

type Pick2 = Pick<SportPick, 'season' | 'turn'> | null | undefined
export function phaseOf(s: Pick2, today: string): Phase | undefined {
  if (!s?.season) return undefined
  return s.season === 'off' && s.turn && daysTo(today, s.turn) <= PRE_DAYS ? 'pre' : s.season
}
/** Which week of getting ready it is, 1 to 6. */
export const preWeek = (s: Pick2, today: string): number => (s?.turn && phaseOf(s, today) === 'pre' ? Math.min(6, Math.max(1, Math.floor((PRE_DAYS - daysTo(today, s.turn)) / 7) + 1)) : 1)
/** The day they gave is here. Nothing switches before they say so. */
export const seasonDue = (s: Pick2, today: string): boolean => !!s?.season && !!s.turn && s.turn <= today

/** One tap on the switch. The old date was about the other season, so it goes. `back` is the date they had before, if it is still ahead. */
export const switchSeason = (pick: SportPick, season: Season, back: string | undefined, today: string): SportPick => ({ ...pick, season, turn: back && back > today ? back : undefined })

type P = Partial<Profile>
/** More: one more set on the big lifts. Less: 2 sets of fewer exercises. Only for workouts they asked to have built for their sport. */
export type Volume = 'more' | 'less'
export function volumeFor(p: P, today: string): Volume | undefined {
  const phase = p.sport?.on ? phaseOf(p.sport, today) : undefined
  if (phase === 'in') return 'less'
  if (p.sport?.lead === 'stamina') return undefined // the extra sets make room for running
  // new lifters and children grow on the normal amount, and fat loss has little food to recover with
  return phase === 'off' && p.level !== 'new' && (p.age ?? 0) >= 14 && p.goal !== 'cut' ? 'more' : undefined
}

export interface Extra { id: 'kick' | 'flex' | 'wrist' | 'finger' | 'run' | 'speed' | 'jumps' | 'rest'; title: string; times: string; how: string; /** what that looks like in their sport */ drill?: Drill; /** the reason, behind "Why this?" */ why?: string }
/** What a result was below the usual one for their position in (lib/results.ts). */
export type Behind = ReadonlySet<'speed' | 'power' | 'stamina'>
const NONE: Behind = new Set()
const once = (n: number) => (n === 1 ? 'Once a week' : n === 2 ? 'Twice a week' : `${n} times a week`)
/** Running, sprints and jumps next to the lifting. `week` counts from the start of the phase. */
export function extrasFor(p: P, phase: Phase, o: { units: Units; week?: number; behind?: Behind }): Extra[] {
  const x = positionOf(p.sport)
  if (!x) return []
  const n = x.pos.needs, behind = o.behind ?? NONE, week = Math.max(1, o.week ?? 1), child = (p.age ?? 0) < 14
  const yd = (a: number, b: number) => (o.units === 'imperial' ? `${a} to ${b} yards` : `${a} to ${b} meters`)
  const runner = x.sport.stamina === 'runs' && n.stamina === 3
  const sore = p.injuries?.includes('knee') || (!!p.weightKg && !!p.heightCm && (p.age ?? 0) >= 18 && bmiOf({ weightKg: p.weightKg, heightCm: p.heightCm }) >= 30)
  const out: Extra[] = x.pos.kicks ? kickExtras(p, phase, week) : careExtras(p, x.pos), by = x.sport.by, d = drillsFor(x.sport.id, x.pos.id, x.pos.like), muscle = p.sport?.lead === 'muscle'
  // the hard workout of their sport goes with the hard days only: never on an easy off season day, and not for children
  const hard = !child && (phase === 'pre' || (runner && phase === 'in') || (phase === 'off' && p.sport?.lead === 'stamina')) ? d.run : undefined
  const run = (times: string, how: string) => out.push({ id: 'run', title: by ? 'Stamina' : 'Running and stamina', times, how, ...(hard ? { drill: hard } : {}) })
  const far = (a: number, b: number) => (d.speed ? 'short sprints' : `sprints of ${yd(a, b)}`)
  // swimmers, riders and rowers sprint in their own sport
  const own = by && { swim: '4 to 6 short, fast swims with full rest.', bike: '4 to 6 short, fast efforts on the bike with full rest.', row: '4 to 6 sets of 10 hard strokes with easy rowing between.', paddle: '4 to 6 sets of 10 hard strokes with easy paddling between.' }[by]
  const speed = (times: string, how: string) => { if ((n.speed || p.sport?.lead === 'speed') && (own || !sore)) out.push({ id: 'speed', title: 'Sprints', times, how: own ?? how, ...(d.speed ? { drill: d.speed } : {}) }) }
  const jumps = (times: string, how: string) => { if ((n.power ?? 0) >= 2 && !sore) out.push({ id: 'jumps', title: 'Jumps', times, how: x.sport.leaps ? `${how} Count the jumps of your practice too: on a day with many, skip these.` : how }) }

  if (phase === 'off') {
    speed(once(!child && !muscle && (n.speed === 3 || behind.has('speed')) ? 2 : 1), `4 to 6 ${far(10, 20)}, as fast as you can with good form. Walk back and rest until you feel fresh.`)
    jumps(once(!child && (n.power === 3 || behind.has('power')) ? 2 : 1), p.level === 'new' || child ? '3 sets of 3 small jumps with soft landings, before you lift.' : '3 sets of 3 to 5 jumps before you lift. Rest 1 to 2 minutes and land softly.')
    if (runner) run('On your usual days', 'Keep it easy, at a pace where you can talk. Save most hard days for when your season gets close.')
    else run(once(!child && !muscle && (n.stamina === 3 || behind.has('stamina')) ? 2 : 1), hard ? 'One easy day: 20 to 30 minutes of running, cycling or swimming at a pace where you can talk. One harder day, like your sport.' : 'An easy 20 to 30 minutes: run, bike or swim at a pace where you can talk. Enough to keep your base, and it leaves energy to grow.')
  } else if (phase === 'pre') {
    speed(once(child ? 1 : 2), `5 to 8 ${far(10, 40)}, with full rest. Add a few with a turn or a stop.`)
    jumps(once(child ? 1 : 2), p.level === 'new' || child ? '3 sets of 3 jumps with soft landings, before you lift.' : '3 to 4 sets of 3 to 5 jumps before you lift.')
    if (runner) run('On your usual days', 'Mostly easy, plus one or two harder days a week. Add no more than about 10% a week.')
    else if (child) run('Once a week', 'Play a game that makes you run, or 20 easy minutes. Your coach adds the rest.')
    else { const r = Math.min(10, 5 + week); run('Twice a week', `${r} rounds of 15 seconds fast and 45 seconds easy, then a round more each week, up to 10.`) }
  } else {
    if (runner) run('With your team or your race plan', STAMINA.runs)
    else run('Practices and games', child ? 'They are all the running you need. Rest on the days between.' : `They are most of your running. In a week with few hard practices or little time in the game, add one day of 15 seconds fast and 45 seconds easy, ${behind.has('stamina') ? '8 to 10' : '6 to 8'} times.`)
    if (!child) speed('Once a week', `3 to 4 ${far(10, 30)} after your warm-up, at least 2 days before a game. Skip it when your legs are heavy.`)
  }
  out.push({ id: 'rest', title: 'Rest', times: 'At least 1 full day a week', how: phase === 'in' ? 'Lift 2 or more days before a game, not the day before. Tired? Skip the extra running, not your sleep.' : (p.age ?? 0) < 18 ? 'No sport and no lifting that day. Over the year, take 2 to 3 months away from your main sport.' : 'Run and lift on different days, or a few hours apart, so both work better.' })
  return out.map((e) => ({ ...e, times: inWordsOf(x.sport, e.times), how: inWordsOf(x.sport, e.how) }))
}

/** Which card above says how to train this, so the Sport page never gives two different amounts. */
export const NEED_CARD: Partial<Record<Need, Extra['id']>> = { speed: 'speed', power: 'jumps', stamina: 'run' }

/** Eating for this part of the year. Numbers only for adults, and foods they are allergic to are left out. */
export function foodFor(p: P, phase: Phase, hide: boolean): string[] {
  const sport = positionOf(p.sport)?.sport, kg = p.weightKg ?? 0, teen = (p.age ?? 0) < 18, g = (x: number) => Math.round((kg * x) / 10) * 10
  const or = (a: string, b: string) => (safeFor(a, p) ? a : b)
  const lines = phase === 'in' ? [
    'Eat more on practice and game days than on rest days. Many players eat too little on exactly those days.',
    'Have a full meal 3 to 4 hours before a game. Choose foods you know, with plenty of carbs.',
    'Good carbs before a game: rice, potatoes and fruit.', 'Pasta or bread work too.',
    'Something small about an hour before, such as a banana.',
    'After practice, eat a meal with carbs and protein within about 2 hours.',
    'Drink water through the whole day, not only at practice.',
    ...(teen || hide || !kg ? [] : [`On days with a hard practice, aim for about ${g(5)} to ${g(7)} g of carbs. On rest days ${g(3)} to ${g(5)} g is enough.`]),
    ...(p.goal === 'cut' ? ['Losing weight during a season costs energy and speed. Think about waiting until it is over.'] : []),
  ] : [
    'Eat 3 meals and 2 or 3 snacks, every day. Skipping breakfast makes it hard to grow.',
    'Have protein at every meal.', or('Eggs, yogurt or milk at breakfast.', 'Tofu, soy yogurt or peanut butter at breakfast.'), or('Chicken, fish, meat or beans at lunch and dinner.', 'Beans, lentils, tofu or tempeh at lunch and dinner.'),
    phase === 'pre' ? 'Your running goes up now, so eat a little more on those days.' : 'You run less now, so the extra food can go to muscle.',
    ...(teen ? ['Food first: you do not need powders to grow.'] : []),
  ]
  if (sport?.looks) lines.unshift(eatEnough(p))
  return safeLines(sport ? lines.map((l) => inWordsOf(sport, l)) : lines, p)
}
/** Why the plan looks like this, and where it comes from. */
export const WHY: Record<Phase, { text: string; from: SourceKey[] }> = {
  off: { text: 'Coaches put the most lifting in the off season, because there are no games to be fresh for. In 43 studies, adding endurance training did not get in the way of muscle or strength, but it did slow down jumping and explosive strength a little, mostly when both were in one session.', from: ['season', 'schumann'] },
  pre: { text: 'Getting stronger carries over to sprinting: across studies, athletes who got stronger legs ran about 3% faster. Running goes up slowly, because sudden jumps in training can cause injuries.', from: ['seitz', 'aap'] },
  in: { text: 'Strength stays with much less work, as long as the weight stays heavy. Soccer players who lifted once a week through the season kept their strength and their sprint speed. With one workout every 2 weeks they lost some of both.', from: ['ronnestad', 'spiering'] },
}
