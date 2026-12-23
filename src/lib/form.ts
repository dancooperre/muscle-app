import type { FormPlan, Quantity, FormRule } from '../data/form'

/**
 * The camera form check, as plain maths that runs on the phone. It gets where 33 points of the body are in each picture,
 * finds the reps, and compares them with the rules in src/data/form.ts. Nothing here knows a single exercise: a new one
 * only needs new data. Flat angles are used, because they are steadier than the depth a single camera guesses.
 */
export type View = 'side' | 'front'
export interface Point { x: number; y: number; /** how sure the camera is, 0 to 1 */ v: number }
/** t in seconds. x and y in the same scale, y goes down. */
export interface Frame { t: number; p: Point[] }

/** The numbers of the points on the left. The right one is always one more. */
export const J = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 } as const
export type Joint = keyof typeof J
export const SURE = 0.5
type Side = 0 | 1

const deg = (r: number) => (r * 180) / Math.PI
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
/** The angle at b, 0 to 180. */
export function angle(a: Point, b: Point, c: Point): number {
  const k = dist(a, b) * dist(c, b)
  return k ? deg(Math.acos(Math.max(-1, Math.min(1, ((a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y)) / k)))) : 180
}
/** How far a line leans away from straight up, with a sign for the side. */
const leaning = (low: Point, high: Point) => deg(Math.atan2(high.x - low.x, low.y - high.y))
const middle = (n: number[]) => { const s = [...n].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0 }
const part = (n: number[], q: number) => { const s = [...n].sort((a, b) => a - b); return s[Math.round((s.length - 1) * q)] ?? 0 }
const torso = (f: Frame) => (dist(f.p[J.shoulder], f.p[J.hip]) + dist(f.p[J.shoulder + 1], f.p[J.hip + 1])) / 2
/** Wide shoulders mean they face the phone. */
const width = (f: Frame) => dist(f.p[J.shoulder], f.p[J.shoulder + 1]) / Math.max(1e-6, torso(f))
const turned = (w: number, view: View) => (view === 'side' ? w > 0.5 : w < 0.35)

/** Everything a rule can measure in one picture. Angles in degrees; `size` is the length of the upper body. */
export const MEASURE: Record<Quantity, (f: Frame, k: Side, size: number) => number> = {
  knee: (f, k) => angle(f.p[J.hip + k], f.p[J.knee + k], f.p[J.ankle + k]),
  hip: (f, k) => angle(f.p[J.shoulder + k], f.p[J.hip + k], f.p[J.knee + k]),
  elbow: (f, k) => angle(f.p[J.shoulder + k], f.p[J.elbow + k], f.p[J.wrist + k]),
  arm: (f, k) => angle(f.p[J.hip + k], f.p[J.shoulder + k], f.p[J.elbow + k]),
  lean: (f, k) => Math.abs(leaning(f.p[J.hip + k], f.p[J.shoulder + k])),
  sway: (f, k) => leaning(f.p[J.hip + k], f.p[J.shoulder + k]),
  leanOverShin: (f, k) => Math.abs(leaning(f.p[J.hip + k], f.p[J.shoulder + k])) - Math.abs(leaning(f.p[J.ankle + k], f.p[J.knee + k])),
  thigh: (f, k) => { const h = f.p[J.hip + k], n = f.p[J.knee + k]; return deg(Math.asin(Math.max(-1, Math.min(1, (n.y - h.y) / Math.max(1e-6, dist(h, n)))))) },
  sag: (f, k) => { // how far the hip is from a straight line: more than 0 hangs below it, less than 0 sticks up
    const s = f.p[J.shoulder + k], h = f.p[J.hip + k], n = f.p[J.knee + k], run = n.x - s.x || 1e-6, y = s.y + ((n.y - s.y) * (h.x - s.x)) / run
    return (180 - angle(s, h, n)) * (h.y > y ? 1 : -1)
  },
  hipHeight: (f, _k, size) => (f.p[27].y + f.p[28].y - f.p[23].y - f.p[24].y) / 2 / size,
  kneeGap: (f) => Math.abs(f.p[25].x - f.p[26].x) / Math.max(1e-6, Math.abs(f.p[27].x - f.p[28].x)),
  stance: (f, _k, size) => Math.abs(f.p[27].x - f.p[28].x) / size,
  elbowLift: (f, k, size) => (f.p[J.shoulder + k].y - f.p[J.elbow + k].y) / size, // 0 is an elbow as high as the shoulder
  elbowLifts: (f, _k, size) => (f.p[11].y + f.p[12].y - f.p[13].y - f.p[14].y) / 2 / size,
  elbowsApart: (f, _k, size) => Math.abs(f.p[11].y - f.p[13].y - f.p[12].y + f.p[14].y) / size,
  hang: (f, k, size) => (f.p[J.shoulder + k].y - f.p[J.wrist + k].y) / size, // how far the shoulders hang below the hands
  // low in a split squat the front thigh is always the flatter one, also when the follower mixes up the legs
  frontThigh: (f, _k, size) => Math.min(MEASURE.thigh(f, 0, size), MEASURE.thigh(f, 1, size)),
  hipTilt: (f) => (f.p[23].y - f.p[24].y) / Math.max(1e-6, dist(f.p[23], f.p[24])),
}
/** The points a plan has to see: only the closest side of the body from the side, both from the front. */
const sees = (f: Frame, plan: FormPlan, view: View, k: Side) => plan.need.every((j) => (view === 'front' ? Math.min(f.p[J[j]].v, f.p[J[j] + 1].v) : f.p[J[j] + k].v) >= SURE)
const near = (f: Frame[], plan: FormPlan): Side => { const sum = (k: number) => f.reduce((a, x) => a + plan.need.reduce((b, j) => b + x.p[J[j] + k].v, 0), 0); return sum(0) >= sum(1) ? 0 : 1 }
const lying = (f: Frame, k: Side) => { const a = MEASURE.lean(f, k, 1); return a > 50 && a < 140 }

/** Is the body in the picture, from the right side and in the right place to start? */
export function ready(f: Frame | undefined, plan: FormPlan, view: View): 'yes' | 'unseen' | 'down' | View {
  if (!f) return 'unseen'
  const k = near([f], plan)
  if (!sees(f, plan, view, k)) return 'unseen'
  if (plan.lying && !lying(f, k)) return 'down'
  return turned(width(f), view) ? view : 'yes'
}

/** A little calmer: one odd picture is taken out, then each point is the average of itself and its neighbours in time. */
function calm(f: Frame[]): Frame[] {
  const mid = (a: number, b: number, c: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c))
  const g = f.map((x, i) => { const a = f[i - 1], b = f[i + 1]; return !a || !b || b.t - a.t > 0.5 ? x : { t: x.t, p: x.p.map((q, j) => ({ x: mid(a.p[j].x, q.x, b.p[j].x), y: mid(a.p[j].y, q.y, b.p[j].y), v: q.v })) } })
  return g.map((x, i) => {
    const by = [g[i - 1], x, g[i + 1]].filter((y): y is Frame => !!y && Math.abs(y.t - x.t) < 0.25)
    return { t: x.t, p: x.p.map((q, j) => ({ x: by.reduce((a, y) => a + y.p[j].x, 0) / by.length, y: by.reduce((a, y) => a + y.p[j].y, 0) / by.length, v: q.v })) }
  })
}

export interface Rep { /** places in the list of pictures: start, the hardest point, end */ from: number; at: number; to: number; /** with the rest before and after it, at most half a second */ before: number; after: number }
/** A rep is a number that goes down from its resting place and comes back. */
export function findReps(n: number[], range: number, near = 7): Rep[] {
  const rest = part(n, 0.85), size = rest - Math.min(...n), out: Rep[] = []
  if (!(size >= range)) return out
  const high = rest - size * 0.25, deep = rest - Math.max(range * 0.7, size * 0.5)
  let from = -1, at = -1
  for (let i = 0; i < n.length; i++) {
    if (n[i] >= high) { if (from >= 0 && at >= 0) {
      let before = from, after = i // the straightest moment comes a little before it leaves its resting place, and after it is back
      while (before > 0 && from - before < near && n[before - 1] >= high) before--
      while (after < n.length - 1 && after - i < near && n[after + 1] >= high) after++
      out.push({ from, at, to: i, before, after })
    } from = i; at = -1 }
    else if (from >= 0 && n[i] <= deep && (at < 0 || n[i] < n[at])) at = i
  }
  return out
}

function look(all: Frame[], plan: FormPlan, view: View) {
  const rep = plan.rep[view], k = near(all, plan), f = calm(all.filter((x) => sees(x, plan, view, k) && (!plan.lying || lying(x, k))))
  const size = middle(f.map(torso)) || 1
  if (!rep) return { f, k, size, reps: [] as Rep[] }
  const up = rep.rises ? -1 : 1, n = f.map((x) => MEASURE[rep.by](x, k, size) * up), still = J[plan.still] + k
  // walking to the phone bends the knees too, so the feet, hips or hands must stay where they are. Now and then the follower
  // mixes up the left and right foot for a moment, so either place counts, and one picture in five may be off.
  return { f, k, size, reps: findReps(n, rep.range).filter((r) => { const there = f.slice(r.from, r.to + 1); return there.filter((x) => Math.min(dist(x.p[still], f[r.from].p[J[plan.still]]), dist(x.p[still], f[r.from].p[J[plan.still] + 1])) > size * 0.35).length <= there.length * 0.2 }) }
}
export const countReps = (all: Frame[], plan: FormPlan, view: View): number => (all.length < 6 ? 0 : look(all, plan, view).reps.length)

/** One rule on one rep: the number, and the moment that shows it best. */
function measure(rule: FormRule, f: Frame[], r: Rep, k: Side, size: number): { v: number; t: number } {
  const g = (x: Frame) => MEASURE[rule.of as Quantity](x, k, size), wide = f.slice(r.before, r.after + 1), rest = () => middle(f.slice(r.before, r.from + 1).map(g)), top = f[r.from], low = f[r.at], end = f[r.to]
  if (rule.of === 'secondsOut') return { v: low.t - top.t, t: low.t }
  if (rule.of === 'secondsBack') return { v: end.t - low.t, t: low.t }
  const best = (list: Frame[], h: (x: Frame) => number) => list.reduce((a, x) => { const v = h(x); return v > a.v ? { v, t: x.t } : a }, { v: -Infinity, t: low.t })
  const inside = f.slice(r.from, r.to + 1), back = f.slice(r.at, r.at + Math.max(2, Math.ceil((r.to - r.at) * 0.6)) + 1)
  switch (rule.at) {
    case 'start': return { v: rest(), t: top.t }
    case 'turn': return { v: g(low), t: low.t }
    case 'most': return best(wide, g)
    case 'least': { const b = best(wide, (x) => -g(x)); return { v: -b.v, t: b.t } }
    case 'leastDeep': { const b = best(f.slice(r.from + Math.ceil((r.at - r.from) / 2), r.at + Math.ceil((r.to - r.at) / 2) + 1), (x) => -g(x)); return { v: -b.v, t: b.t } }
    case 'middle': return { v: middle(inside.map(g)), t: low.t }
    case 'change': { const calm = rest(); return best(inside, (x) => Math.abs(g(x) - calm)) }
    case 'moreOnTheWayBack': { const b = best(back, g); return { v: b.v - g(low), t: b.t } }
  }
}
const wrong = (v: number, r: Pick<FormRule, 'over' | 'under'>) => (r.over !== undefined && v > r.over) || (r.under !== undefined && v < r.under)

export interface Seen { ok: true; reps: number; view: View; /** ids of rules, the most important first */ faults: string[]; fine: string[]; /** when each mistake shows best, in seconds, and the point to circle */ when: Record<string, { t: number; joint: number }>; /** what was measured, for testing */ numbers: Record<string, number>[] }
export type Checked = Seen | { ok: false; why: 'unseen' | 'norep' | View }

export function check(all: Frame[], plan: FormPlan, view: View, aim?: string): Checked {
  const { f, k, size, reps } = look(all, plan, view)
  if (all.length < 8 || f.length < 8 || (!plan.lying && f.length < all.length * 0.5)) return { ok: false, why: 'unseen' }
  if (turned(middle(f.map(width)), view)) return { ok: false, why: view }
  if (!reps.length) return { ok: false, why: 'norep' }
  const hits: Record<string, number[]> = {}, when: Seen['when'] = {}, tried = new Set<string>()
  const numbers = reps.map((r) => {
    const facts: Record<string, number> = { t: Math.round(f[r.at].t * 100) / 100 }
    for (const rule of plan.rules) {
      if (rule.view !== view) continue
      if (rule.only && !wrong(measure({ ...rule, ...rule.only }, f, r, k, size).v, rule.only)) continue
      const m = measure(rule, f, r, k, size)
      tried.add(rule.id); facts[rule.id] = Math.round(m.v * 100) / 100
      if (wrong(m.v, rule)) { (hits[rule.id] ??= []).push(m.t); when[rule.id] ??= { t: m.t, joint: J[rule.joint] + k } }
    }
    return facts
  })
  // it has to happen in at least half of the reps
  const found = [...tried].filter((id) => (hits[id]?.length ?? 0) >= reps.length / 2)
  const faults = aim && found.includes(aim) ? [aim, ...found.filter((x) => x !== aim)] : found
  return { ok: true, reps: reps.length, view, faults, fine: [...tried].filter((id) => !hits[id]), when, numbers }
}

// ---- saved data ------------------------------------------------------------------------------------------------
/** Only words are kept: the day and the last thing to fix. Never a picture. */
export interface FormNote { date: string; reps: number; fix?: string }
export function cleanForm(v: unknown): Record<string, FormNote> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
  return Object.fromEntries(Object.entries(v as Record<string, Partial<FormNote> | null>).flatMap(([id, x]) => (x && typeof x.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.date) && Number.isInteger(x.reps) && x.reps! > 0 && x.reps! < 100
    ? [[id.slice(0, 60), { date: x.date, reps: x.reps!, ...(typeof x.fix === 'string' ? { fix: x.fix.slice(0, 30) } : {}) }]] : [])))
}
