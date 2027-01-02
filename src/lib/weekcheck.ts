import { safeLines } from './allergens'
import { CUT_STEP_KCAL, GOAL_LABEL } from './nutrition'
import type { ShakeStage } from './shakes'
import type { LiftTrend } from './records'
import { canJudge, waistTrend, weekAvg, weekTrend, type Daily, type WeekTrend } from './trend'
import { tooLight } from './goals'
import { BREAK_QUIET_DAYS, floorFor, targetsFor, type Change, type PlanChange, type Tuning } from './tuning'
import type { Goal, Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

/** Percent of body weight a week that each goal aims for. */
export const AIM: Record<Goal, { min: number; max: number }> = {
  lean: { min: 0.25, max: 0.5 }, hard: { min: 0.25, max: 0.5 }, max: { min: 0.25, max: 0.5 }, cut: { min: -1, max: -0.5 }, same: { min: -0.25, max: 0.25 },
}
export const HEAVIER_KG = 5
const RE_WEIGH_KG = 2.5
/** Water moves the scale in the first 2 weeks after a start or a change. */
const SETTLE_DAYS = 13
/** An offer they took this recently, that did not fix it, leads to the next step. */
const AGAIN_DAYS = 49
/** Gaining for this long, or this much heavier, is when we ask an adult if they want a break from it (Dan, December 31, 2026). */
const BREAK_AFTER_DAYS = 182
const BREAK_AFTER_GAIN = 0.1
const BREAK_WEEKS = 4

export type Kind = 'fast' | 'slow' | 'stall' | 'fastloss' | 'weaker' | 'weight' | 'break'
export interface Choice { id: string; label: string; note?: string; change: Change }
export interface Offer { kind: Kind; title: string; why: string; choices: Choice[]; stage?: ShakeStage; /** ask "What was hardest?" before showing anything */ ask?: boolean; again: boolean }
export interface CheckInput { p: Profile; tuning: Tuning; weights: Daily; waists: Daily; lifts?: LiftTrend; programStart?: string; week: number; date: string }
export interface Check {
  trend: WeekTrend; aim: { min: number; max: number }
  /** young: under 14 nothing is ever changed. maint: eating at maintenance on purpose. */
  status: 'nodata' | 'early' | 'rough' | 'maint' | 'young' | 'ok' | 'offer' | 'quiet'
  offer?: Offer
  stage?: { id: ShakeStage; why: string }
  /** dropping fast for 3 weeks without trying to */
  doctor: boolean
  waist?: ReturnType<typeof waistTrend>; lifts?: LiftTrend
}
const plus = (date: string, n: number) => ymd(addDays(parseYmd(date), n))

/** When the current plan started: the program, or the last change to it. */
export const planSince = (i: Pick<CheckInput, 'programStart' | 'tuning'>): string | undefined =>
  [i.programStart, i.tuning.changes[i.tuning.changes.length - 1]?.date].filter((x): x is string => !!x).sort().pop()

/** Look at the weights once a week and say what, if anything, is worth changing. It never changes the plan by itself. */
export function weeklyCheck(i: CheckInput): Check {
  const { p, tuning: t, weights, date } = i
  const trend = weekTrend(weights, date), waist = waistTrend(i.waists, date)
  const aim = AIM[p.goal]
  const out = { trend, aim, waist, lifts: i.lifts, doctor: droppingFast(i) }
  const stage = stageFor(i, trend.rate)
  if (p.age < 14) return { ...out, status: 'young' }
  if (trend.rate === undefined) return { ...out, status: 'nodata', stage }
  if (t.maintUntil && date <= t.maintUntil) return { ...out, status: 'maint' }
  // eating at maintenance keeps the scale flat on purpose, so the 2 weeks after it are not judged either
  const since = [planSince(i), t.maintUntil].filter((x): x is string => !!x).sort().pop()
  if (since && date < plus(since, SETTLE_DAYS)) return { ...out, status: 'early', stage }
  if (!canJudge(weights, date)) return { ...out, status: 'rough', stage }
  // they said no to a break today: one question a day is enough
  if (t.quiet.break === plus(date, BREAK_QUIET_DAYS)) return { ...out, status: 'quiet' }
  const offer = breakOffer(i, trend) ?? findOffer(i, trend)
  if (!offer) return { ...out, status: 'ok', stage }
  const quiet = t.quiet[offer.kind]
  return quiet && date < quiet ? { ...out, status: 'quiet' } : { ...out, status: 'offer', offer }
}

/** More than 1% a week for 3 weeks when losing was not the plan. */
export function droppingFast({ p, weights, date, tuning }: Pick<CheckInput, 'p' | 'weights' | 'date' | 'tuning'>): boolean {
  if (p.goal === 'cut' && !(tuning.maintUntil && date <= tuning.maintUntil)) return false
  return [0, 7, 14].every((k) => { const r = weekTrend(weights, plus(date, -k)); return r.change !== undefined && r.before !== undefined && r.change / r.before < -0.01 })
}

/** The shake stage that fits right now, with the reason in one line. Fat loss and same weight have no stages. */
export function stageFor(i: Pick<CheckInput, 'p' | 'weights' | 'week' | 'date' | 'programStart' | 'tuning'>, rate?: number): Check['stage'] {
  if (i.p.goal === 'cut' || i.p.goal === 'same') return undefined
  if (i.week <= 4) return { id: 'start', why: 'Your first 4 weeks: one easy shake a day while your body gets used to eating more.' }
  const dates = Object.keys(i.weights).filter((d) => d <= i.date).sort(), first = dates[0] ? i.weights[dates[0]] : i.p.weightKg
  const now = weekTrend(i.weights, i.date).now
  if (now !== undefined && now - first >= HEAVIER_KG && (rate === undefined || rate <= 0.5)) return { id: 'heavier', why: 'You are a good bit heavier than when you started, and a bigger body needs more protein.' }
  return { id: 'building', why: 'You are building at a good pace, so your shake fits your calorie goal.' }
}

const took = (t: Tuning, kind: Kind, date: string): PlanChange | undefined => [...t.changes].reverse().find((c) => c.kind === kind && c.date >= plus(date, -AGAIN_DAYS))
const moreFood = (kcal: number) => `${kcal > 0 ? `${kcal} more` : `${-kcal} fewer`} calories a day`

/** Switching goals also has to move the calories the right way after earlier corrections. */
function switchTo(i: CheckInput, goal: Goal, dir: 1 | -1): Change {
  const now = targetsFor(i.p, i.tuning, i.date).kcal, next = targetsFor({ ...i.p, goal }, undefined, i.date).kcal
  const off = dir > 0 ? Math.max(0, now + 100 - next) : Math.min(0, now - 100 - next)
  return { goal, kcal: off, steps: 0, cardio: 0 }
}

/**
 * Nobody should gain for years without being asked. Adults who gained for 6 months, or are 10% heavier, may take a few weeks at the same weight.
 * It counts from the first weigh-in, or from the last time they were not gaining on purpose. After a "no" the other offers go on as always.
 */
function breakOffer(i: CheckInput, trend: WeekTrend): Offer | undefined {
  const { p, tuning: t, weights, date } = i
  if (p.age < 18 || p.goal === 'cut' || p.goal === 'same' || trend.now === undefined || tooLight({ ...p, weightKg: trend.now })) return undefined
  if (t.quiet.break && date < t.quiet.break) return undefined
  const from = [t.maintUntil, ...t.changes.map((c) => (c.kind === 'break' ? plus(c.date, BREAK_WEEKS * 7) : c.before.goal === 'cut' || c.before.goal === 'same' ? c.date : undefined))].filter((x): x is string => !!x).sort().pop() ?? ''
  const first = Object.keys(weights).filter((d) => d >= from && d <= date).sort()[0]
  const then = first && weekAvg(weights, plus(first, 6))?.kg
  if (!first || !then) return undefined
  const gain = trend.now / then - 1, long = date >= plus(first, BREAK_AFTER_DAYS) && gain >= 0.02
  if (!long && gain < BREAK_AFTER_GAIN) return undefined
  // what they burn has to come from what they weigh now, or a break would be a diet
  const weight = Math.abs(trend.now - p.weightKg) >= RE_WEIGH_KG ? { weightKg: Math.round(trend.now * 10) / 10 } : {}
  return { kind: 'break', again: false, title: 'A break from gaining', why: `${long ? 'You have been gaining for 6 months or more.' : 'You are a good bit heavier than when you started.'} Well done! The longer you gain, the more of it can be fat, so some people like a few weeks at the same weight. You keep lifting the same way. It is up to you.`, choices: [
    { id: 'maint', label: `${BREAK_WEEKS} weeks at the same weight`, note: 'You eat what you burn for a while. After that your plan goes on by itself.', change: { maintUntil: plus(date, BREAK_WEEKS * 7), ...weight } },
    { id: 'same', label: 'Stay at this weight', note: `This switches your goal to "${GOAL_LABEL.same}". You can go back to gaining any time.`, change: { goal: 'same', kcal: 0, steps: 0, cardio: 0, ...weight } },
  ] }
}

function findOffer(i: CheckInput, trend: WeekTrend): Offer | undefined {
  const { p, tuning: t, date } = i, waist = waistTrend(i.waists, date), rate = trend.rate!, now = targetsFor(p, t, date).kcal
  const again = (k: Kind) => took(t, k, date)
  const maint = (weeks: number): Choice => ({ id: 'maint', label: `${weeks} weeks at maintenance`, note: 'You eat what you burn for a while, then go back to your plan.', change: { maintUntil: plus(date, weeks * 7) } })
  const eat = (kcal: number): Choice => ({ id: 'kcal', label: moreFood(kcal), change: { kcal: t.kcal + kcal } })
  const room = now - CUT_STEP_KCAL >= floorFor(p)

  if (p.goal === 'cut') {
    if (rate < 0 && i.lifts === 'down') {
      const second = !!again('weaker')
      return { kind: 'weaker', again: second, title: second ? 'Take a break from losing weight' : 'Eat a little more to keep your strength', why: 'Your weight and your big lifts both went down for 2 weeks. That can mean you are losing muscle, not just fat.',
        choices: second ? [maint(4)] : [{ id: 'kcal', label: 'More food, one less cardio day', note: 'Hit your protein goal every day.', change: { kcal: t.kcal + CUT_STEP_KCAL, cardio: t.cardio - 1 } }] }
    }
    if (rate < -1) {
      const second = !!again('fastloss')
      return { kind: 'fastloss', again: second, title: second ? 'Switch to a smaller deficit' : 'Eat a little more', why: 'You are losing more than 1% of your body weight a week. Slower protects your muscle. If you feel unwell, talk to a doctor.',
        choices: [{ id: 'kcal', label: moreFood(CUT_STEP_KCAL), change: { kcal: Math.min(t.kcal + CUT_STEP_KCAL, targetsFor(p, undefined, date).maint - targetsFor(p, undefined, date).base) } }] }
    }
    if (rate > -0.5) {
      const second = !!again('stall')
      return { kind: 'stall', again: second, ask: true, title: 'Fat loss has slowed down', why: 'You lost less than 0.5% of your body weight a week for 2 weeks. That happens to almost everyone, so let us find what fits.', choices: second ? [maint(2)] : [] }
    }
    return reWeigh(i, trend)
  }

  if (p.goal === 'same') {
    if (rate > 0.25) {
      const second = !!again('fast')
      if (!room) return undefined
      return { kind: 'fast', again: second, title: 'Eat a little less', why: `Your weight has gone up for 2 weeks, and this plan keeps it the same.${waist === 'up' ? ' Your waist is growing too.' : ''}`,
        choices: [eat(-CUT_STEP_KCAL), second && waist === 'up' ? { id: 'cut', label: `Switch to "${GOAL_LABEL.cut}"`, change: switchTo(i, 'cut', -1) } : { id: 'lean', label: 'I want to gain', note: `This switches your goal to "${GOAL_LABEL.lean}".`, change: { goal: 'lean', kcal: 0, steps: 0, cardio: 0 } }] }
    }
    if (rate < -0.25) return { kind: 'slow', again: !!again('slow'), title: 'Eat a little more', why: 'Your weight has gone down for 2 weeks, and this plan keeps it the same.', choices: [eat(CUT_STEP_KCAL)] }
    if (i.lifts === 'down') return again('weaker')
      ? { kind: 'weaker', again: true, title: `Switch to "${GOAL_LABEL.lean}"`, why: 'Your weight is steady, but your big lifts are still going down. A little extra food helps you build.', choices: [{ id: 'lean', label: `Switch to "${GOAL_LABEL.lean}"`, change: switchTo(i, 'lean', 1) }] }
      : { kind: 'weaker', again: false, title: 'Eat a little more to get stronger', why: 'Your weight is steady, but your big lifts went down for 2 weeks. That can mean you eat too little to build muscle.', choices: [{ ...eat(CUT_STEP_KCAL), note: 'Hit your protein goal every day, and sleep 7 to 9 hours.' }] }
    return reWeigh(i, trend)
  }

  if (rate > 0.5) {
    const second = again('fast'), leaner = p.goal !== 'lean'
    const why = 'You gained more than 0.5% of your body weight a week for 2 weeks. Faster than that is mostly fat, not muscle.'
    if (leaner && (second || p.goal === 'max')) return { kind: 'fast', again: !!second, stage: 'fast', title: `Switch to "${GOAL_LABEL.lean}"`, why, choices: [
      { id: 'lean', label: `Switch to "${GOAL_LABEL.lean}"`, change: switchTo(i, 'lean', -1) },
      ...(second && waist === 'up' && i.lifts !== 'up' ? [maint(4)] : []),
    ] }
    if (second && waist === 'up' && i.lifts !== 'up') return { kind: 'fast', again: true, stage: 'fast', title: 'A few weeks at maintenance', why: `${why} Your waist is growing and your big lifts are not, so a short break from gaining makes sense.`, choices: [maint(3)] }
    return room ? { kind: 'fast', again: !!second, stage: 'fast', title: 'Eat a little less', why, choices: [{ ...eat(-CUT_STEP_KCAL), note: 'And a lighter shake, with less honey and oil.' }] } : undefined
  }
  if (rate < 0.25) {
    const second = !!again('slow'), why = `Your weight ${rate < -0.1 ? 'went down' : rate < 0.1 ? 'stayed flat' : 'went up only a little'} for 2 weeks, so you need more food to grow.`
    if (t.kcal + CUT_STEP_KCAL > 600) return undefined
    const more: Choice = { ...eat(CUT_STEP_KCAL), note: second ? 'And a second shake a day.' : 'And a bigger shake.' }
    return { kind: 'slow', again: second, stage: 'stalled', title: second ? 'Add a second shake' : 'Eat a little more', why, choices: second && p.goal === 'lean' ? [more, { id: 'hard', label: `Switch to "${GOAL_LABEL.hard}"`, change: switchTo(i, 'hard', 1) }] : [more] }
  }
  return reWeigh(i, trend)
}

/** "Is it working?" for people who stay at the same weight: the scale can not say, so the waist and the lifts do. */
export function sameWeightNews(c: Pick<Check, 'waist' | 'lifts'>): string {
  const { waist, lifts } = c
  if (!waist && !lifts) return 'Log your workouts and measure your waist once a month. Then we can tell you if it is working.'
  if (lifts === 'up') return waist === 'up' ? 'You are getting stronger, but your waist is growing too. Check your portions.' : waist === 'down' ? 'It is working: you are getting stronger and your waist is smaller.' : waist === 'same' ? 'It is working: you are getting stronger and your waist is the same.' : 'You are getting stronger, which is a good sign. Measure your waist once a month to be sure.'
  if (waist === 'down') return 'Your waist is getting smaller, which is a good sign. Now try to add a rep here and there.'
  if (waist === 'up') return 'Your waist is growing and your lifts are not. Check your portions and your protein.'
  return `${lifts === 'down' ? 'Your big lifts are going down.' : lifts === 'same' ? 'Your big lifts are holding steady.' : 'Your waist is the same.'} This plan is slow, so give it 8 to 12 weeks, and hit your protein every day.`
}

/** The plan still uses the weight from the quiz. After a real change, offer to use the new one. */
function reWeigh({ p }: CheckInput, trend: WeekTrend): Offer | undefined {
  if (trend.now === undefined || Math.abs(trend.now - p.weightKg) < RE_WEIGH_KG) return undefined
  const kg = Math.round(trend.now * 10) / 10
  return { kind: 'weight', again: false, title: 'Update your plan to your new weight', why: 'Your calories and protein are still worked out from your old weight.', choices: [{ id: 'weight', label: 'Use my new weight', change: { weightKg: kg } }] }
}

// ---- when fat loss stalls ---------------------------------------------------------------------
export type Hard = 'unsure' | 'missed' | 'hungry' | 'out' | 'busy' | 'sleep' | 'nothing'
export const HARD: { id: Hard; label: string }[] = [
  { id: 'hungry', label: 'Hungry' }, { id: 'busy', label: 'Busy' }, { id: 'out', label: 'Eating out' }, { id: 'missed', label: 'Missed workouts' },
  { id: 'sleep', label: 'Poor sleep' }, { id: 'unsure', label: 'Not sure what I ate' }, { id: 'nothing', label: 'Nothing, all on plan' },
]
export interface Fix { id: Hard; title: string; tips: string[]; choices: Choice[] }
/** One thing at a time: the answer that explains the most comes first. */
const ORDER: Hard[] = ['unsure', 'missed', 'hungry', 'out', 'busy', 'sleep', 'nothing']
/** Never a tip with a food they are allergic to. */
export function stallFix(i: CheckInput, picked: Hard[]): Fix | undefined {
  const f = fixFor(i, picked)
  return f && { ...f, tips: safeLines(f.tips, i.p).slice(0, 4) }
}
function fixFor(i: CheckInput, picked: Hard[]): Fix | undefined {
  const { p, tuning: t, date } = i
  const id = ORDER.find((x) => picked.includes(x))
  if (!id) return undefined
  const same = (label: string): Choice => ({ id, label, change: {} })
  switch (id) {
    case 'unsure': return { id, title: 'Tick off your meals for one week', tips: ['Tick each meal on the Eat tab, that is all.', 'Your calories stay the same until we know more.'], choices: [same('I will tick my meals')] }
    case 'missed': return { id, title: 'Make your workouts easier to fit in', tips: ['A shorter workout you do beats a long one you skip.'], choices: [
      ...((p.workoutMins ?? 45) >= 35 ? [{ id: 'shorter', label: '15 minutes shorter', change: { workoutMins: (p.workoutMins ?? 45) - 15 } }] : []),
      ...(p.daysPerWeek > 2 ? [{ id: 'fewer', label: 'One workout less a week', change: { daysPerWeek: p.daysPerWeek - 1 } }] : []),
      ...((p.workoutMins ?? 45) < 35 && p.daysPerWeek <= 2 ? [same('Keep it, I will try again')] : [])] }
    case 'hungry': return { id, title: 'More filling food, same calories', tips: ['Start each meal with vegetables or soup.', 'Have protein at every meal: eggs, chicken, fish, beans or yogurt.', 'Beans, lentils and tofu fill you up for few calories.', 'Have protein on every plate, before the rice or potatoes.', 'Swap juice and soda for water or fruit.'], choices: [same('I will try this')] }
    case 'out': return { id, title: 'Simple swaps when you eat out', tips: ['Pick grilled over fried.', 'Get the sauce on the side.', 'Drink water or a diet drink.'], choices: [same('I will try this')] }
    case 'busy': return { id, title: 'Quick meals for busy days', tips: ['Rotisserie chicken with a bag of salad and microwave rice.', 'Greek yogurt with fruit and oats.', 'Canned tuna and beans in a wrap.', 'Canned beans with salsa and microwave rice.', 'Tofu and frozen vegetables in one pan.'], choices: [same('I will try this')] }
    case 'sleep': return { id, title: 'Make sleep the goal this week', tips: ['Same bedtime every night, 7 to 9 hours.', 'No caffeine after lunch.', 'Your calories stay the same.'], choices: [same('Sleep is my goal this week')] }
    case 'nothing': return { id, title: 'Change one thing', tips: ['You did everything right. Pick one, and we look again in 2 weeks.'], choices: [
      ...(targetsFor(p, t, date).kcal - CUT_STEP_KCAL >= floorFor(p) ? [{ id: 'kcal', label: moreFood(-CUT_STEP_KCAL), change: { kcal: t.kcal - CUT_STEP_KCAL } }] : []),
      ...(t.steps < 3000 ? [{ id: 'steps', label: '1,000 more steps a day', change: { steps: t.steps + 1000 } }] : []),
      ...(t.cardio < 2 ? [{ id: 'cardio', label: 'One more cardio day', change: { cardio: t.cardio + 1 } }] : [])] }
  }
}
