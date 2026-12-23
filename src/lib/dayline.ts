import { FOODS, type Food } from '../data/foods'
import { SNACKS, type SnackKind } from '../data/snacks'
import type { FoodDay, Meal } from './food'
import { suits } from './foods'
import { mealTimes, type ReminderTimes } from './reminders'
import type { Goal, Profile } from './types'

/**
 * The day's goal: a line that climbs from waking up to bedtime, and kind words that fit where it is now.
 * Going over: fine for a bulk, close to the target for the middle goals, best avoided for fat loss. Never a sum to pay back.
 * Sources: Helms and others 2023 (a surplus of 15% mostly added fat, not more muscle), Snijders and others 2019 (protein before bed).
 */
export type Room = 'free' | 'close' | 'stay'
export const roomFor = (goal: Goal): Room => (goal === 'hard' || goal === 'max' ? 'free' : goal === 'cut' ? 'stay' : 'close')
/** From here on we say that it is enough. Above this a bulk mostly adds fat. */
export function upperFor(goal: Goal, kcal: number): number {
  const r = roomFor(goal)
  return Math.round(r === 'free' ? kcal + 500 : r === 'close' ? kcal * 1.1 : kcal + 100)
}

/** How the goal of this plan works, in one line under the chart. */
export const aimText = (goal: Goal): string => ({ free: 'Your plan: reach the goal line. Going over is fine.', close: 'Your plan: land close to the goal line.', stay: 'Your plan: stay on the goal line or just under it, but not far under.' })[roomFor(goal)]
/** Where the day stands after a meal, for the kind of plan they are on. */
export function standing(goal: Goal, kcal: number, target: number): string {
  const r = roomFor(goal), left = target - kcal
  if (left > target * 0.03) return `${(Math.round(left / 10) * 10).toLocaleString('en-US')} kcal ${r === 'stay' ? 'left' : 'to go'} today.`
  if (kcal <= target * 1.03) return 'Right on your goal for today.'
  if (kcal <= upperFor(goal, target)) return r === 'free' ? 'Past your goal, and that is fine on this plan.' : 'Just past your goal, which is close enough.'
  return r === 'free' ? 'Well past your goal. That is enough for today, because more mostly turns into fat.' : r === 'close' ? 'Over your goal today. One day does not change your results.' : 'Over your goal today. The week counts, not one day, so eat normally tomorrow.'
}

type Times = Pick<ReminderTimes, 'wake' | 'sleep' | 'shake'>
export const minsOf = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
export const nowMins = (d: Date): number => d.getHours() * 60 + d.getMinutes()
/** From waking up to bedtime. A bedtime after midnight ends the chart at midnight, because then a new day starts. */
export function hoursOf(t: Times): { from: number; to: number } {
  const from = minsOf(t.wake), bed = minsOf(t.sleep)
  return { from, to: bed <= from ? 1440 : bed }
}

export interface Point { min: number; name: string; kcal: number; protein: number }
const at = (ms: number | undefined, date: string): number | undefined => {
  if (!ms) return undefined
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` === date ? nowMins(d) : undefined
}
/** What they had, in order, added up. Meals ticked before times were saved sit at their usual hour. */
export function pointsOf(day: FoodDay, meals: Meal[], t: Times, date: string): Point[] {
  const usual = mealTimes(meals.length, t.wake, t.sleep)
  const all = [
    ...Object.entries(day.meals).map(([id, x]) => { const k = meals.findIndex((m) => m.id === id); return { min: at(x.at, date) ?? (k < 0 ? hoursOf(t).from : minsOf(usual[k])), name: x.what ? `${meals[k]?.name ?? 'Meal'}: ${x.what}` : meals[k]?.name ?? 'Meal', kcal: x.kcal, protein: x.protein } }),
    ...day.log.map((x) => ({ min: at(x.at, date) ?? hoursOf(t).from, name: x.name, kcal: x.kcal, protein: x.protein })),
  ].sort((a, b) => a.min - b.min)
  let kcal = 0, protein = 0
  return all.map((x) => ({ ...x, kcal: (kcal += x.kcal), protein: (protein += x.protein) }))
}
/** How much of the day's food is usually eaten by now, 0 to 1. */
export function paceAt(min: number, meals: Meal[], shakeKcal: number, t: Times): number {
  const usual = mealTimes(meals.length, t.wake, t.sleep), sum = meals.reduce((n, m) => n + m.kcal, 0) + shakeKcal
  if (sum <= 0) return 0
  return (meals.reduce((n, m, k) => n + (minsOf(usual[k]) <= min ? m.kcal : 0), 0) + (minsOf(t.shake) <= min ? shakeKcal : 0)) / sum
}

// ---- the words ---------------------------------------------------------------------------------------
export type Mood = 'start' | 'behind' | 'going' | 'almost' | 'protein' | 'done' | 'past'
export interface DayTalk { mood: Mood; title: string; text: string; /** what to suggest, or nothing */ snack?: SnackKind; snackTitle?: string }
export interface TalkInput {
  goal: Goal; had: { kcal: number; protein: number }; target: { kcal: number; protein: number }
  min: number; pace: number; times: Times
  /** under 18 or numbers hidden: no numbers, and nothing about eating less */
  quiet?: boolean; minor?: boolean
  /** with numbers hidden the ticks count */
  part?: number
  /** changes the wording from day to day */
  day?: number
  shake?: boolean
}
const n = (x: number) => (Math.max(10, Math.round(x / 10) * 10)).toLocaleString('en-US')
export function dayTalk(i: TalkInput): DayTalk {
  const { from, to } = hoursOf(i.times), left = to - i.min, evening = i.min >= Math.min(17 * 60, to - 300) && i.min > from
  const pick = (...x: string[]) => x[(i.day ?? 0) % x.length]
  const kcal = i.part ?? (i.target.kcal > 0 ? i.had.kcal / i.target.kcal : 1), protein = i.part ?? (i.target.protein > 0 ? i.had.protein / i.target.protein : 1)
  const room = roomFor(i.goal), needK = i.target.kcal - i.had.kcal, needP = Math.ceil(i.target.protein - i.had.protein)
  const say = (mood: Mood, title: string, text: string, snack?: SnackKind, snackTitle?: string): DayTalk => ({ mood, title, text, ...(snack ? { snack, snackTitle } : {}) })
  const kind: SnackKind = protein < 0.9 && protein <= kcal ? 'protein' : 'energy'

  if (i.minor || i.quiet) {
    if (kcal <= 0) return evening ? say('behind', 'There is still time to eat well', 'Start with one good meal or your shake.', 'energy', 'Easy to start with') : say('start', pick('A new day', 'Ready when you are'), 'Tick your first meal and watch the line move.')
    if (kcal >= 1) return say('done', pick('You did it today', 'All done for today'), i.minor ? 'Still hungry? Have some more. Your body is growing.' : 'That is all you need today. Still hungry? Have something you like.')
    if (kcal >= 0.7) return say('almost', pick("You're almost there", 'So close now'), 'One more and today is done.', 'protein', 'A good last snack')
    return kcal + 0.2 < i.pace ? say('behind', 'Time for something to eat', 'Your next meal gets you right back on track.', 'energy', 'Quick ideas') : say('going', pick('Going well', 'Keep it up'), 'You are right on track. Keep going.')
  }

  const top = upperFor(i.goal, i.target.kcal)
  if (i.had.kcal > top) {
    const rest = protein < 0.9 ? ` You are still ${needP} g short on protein, so make the next thing you eat a protein food.` : ''
    if (room === 'free') return say('past', 'Goal passed, and well fed', `Going over is fine when you bulk. More than this mostly turns into fat, so there is no need to push further.${rest}`)
    if (room === 'close') return say('past', 'A little over today', `One day does not change your results. Tomorrow is a normal day, with nothing to make up for.${rest}`, 'light', 'Still hungry? These fill you up')
    return say('past', "Past today's goal, and that happens", `What counts is the week, not one day. Eat normally tomorrow and do not skip meals to make up for it.${rest}`, 'light', 'Still hungry? These fill you up')
  }
  if (kcal >= 0.97 && protein < 0.9) return say('protein', 'Energy done, protein is next', `${needP} g of protein to go.${room === 'free' ? ' Going a bit over on calories is fine.' : ' Pick something lean.'}`, 'protein', 'Mostly protein')
  if (kcal >= 0.97) {
    if (left > 180) return room === 'free' ? say('done', pick("You've reached your goal early", 'Goal reached, with time to spare'), 'Hungry later? Eat a bit more. That is fine when you bulk.', 'protein', 'If you get hungry later')
      : say('done', pick("You've reached your goal early", 'Goal reached, with time to spare'), 'Hungry later? These fill you up for few calories.', 'light', 'Light snacks')
    return say('done', pick("You've reached your goal", 'Done for today. Great work'), 'That is what builds muscle. Sleep does the rest.')
  }
  if (kcal <= 0) return evening ? say('behind', 'There is still time today', 'Start with your next meal, or drink a shake. Something is always better than nothing.', kind, 'Easy to start with')
    : say('start', pick('A new day, a fresh line', 'Ready when you are', "Let's fill it up"), 'Tick your first meal and watch the line climb.')
  if (kcal >= 0.8) return say('almost', pick("You're almost there. Keep pushing", 'So close. One more push', 'Nearly done for today'), `About ${n(needK)} kcal${needP > 0 ? ` and ${needP} g protein` : ''} to go.`, evening || left < 300 ? kind : undefined, 'These would do it')
  // for fat loss, a slow day is not a problem as long as there is protein
  if (evening && (room !== 'stay' || protein < 0.7)) return say('behind', pick('Still time to get closer', 'The evening can do a lot'), `About ${n(needK)} kcal${needP > 0 ? ` and ${needP} g protein` : ''} to go. ${i.shake ? 'Your shake covers a big part. ' : ''}Get as close as feels good.`, kind, 'Snacks that help tonight')
  if (kcal + 0.2 < i.pace) return say('behind', pick('Time to refuel', 'Your muscles are waiting for food'), 'You are a little behind your usual day. A meal or a shake gets you back.', kind, 'Quick ideas')
  return say('going', kcal >= 0.5 ? pick('Past halfway. Keep going', 'More than half done') : pick('Good start. Keep going', 'You are on your way'), 'You are right on track for today.')
}

const BY_NAME = new Map(FOODS.map((f) => [f.name, f]))
/** Snacks this person can have, other ones every day. Never the light ones under 18. */
export function snacksFor(kind: SnackKind, p: Partial<Profile>, day = 0, max = 3): Food[] {
  const list = SNACKS[kind === 'light' && (p.age ?? 0) < 18 ? 'energy' : kind].flatMap((x) => BY_NAME.get(x) ?? []).filter((f) => suits(f, p))
  const k = list.length ? day % list.length : 0
  return [...list.slice(k), ...list.slice(0, k)].slice(0, max)
}
export const clock = (min: number): string => { const h = Math.floor(min / 60) % 24, m = Math.round(min % 60); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}` }
