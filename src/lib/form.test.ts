import { describe, expect, it } from 'vitest'
import { EXERCISE_BY_ID } from '../data/exercises'
import { FORM_OF, PLANS, SOURCES, planFor, type FormPlan } from '../data/form'
import TRACKS from './form.tracks.json'
import { check, cleanForm, countReps, findReps, ready, type Checked, type Frame, type Point, type View } from './form'

// ---- a made-up stick person, moved by angles ----------------------------------------------------------------------
type Pose = Partial<Record<number, [number, number]>>
const rad = (d: number) => (d * Math.PI) / 180
/** From a point, a length and an angle from straight up (more than 0 leans to the right). y goes down. */
const go = ([x, y]: [number, number], len: number, d: number): [number, number] => [x + len * Math.sin(rad(d)), y - len * Math.cos(rad(d))]
const frame = (t: number, pose: Pose, v = 0.95): Frame => ({ t, p: Array.from({ length: 33 }, (_, i): Point => { const q = pose[i] ?? [0, 0]; return { x: q[0], y: q[1], v: pose[i] ? v : 0.1 } }) })
/** From the side both halves of the body are on top of each other. */
const both = (o: Record<number, [number, number]>): Pose => Object.fromEntries(Object.entries(o).flatMap(([k, q]) => [[k, q], [Number(k) + 1, [q[0] + 0.02, q[1]]]]))
/** Out and back for a number of reps, 0 at rest and 1 at the hardest point. */
function film(pose: (s: number, back: boolean) => Pose, { reps = 3, out = 1.2, back = 1.2, fps = 15, v = 0.95 } = {}): Frame[] {
  const f: Frame[] = [], one = 0.8 + out + back
  for (let t = 0; t <= one * reps + 0.8; t += 1 / fps) {
    const x = t % one, k = Math.floor(t / one) >= reps ? 0 : x < 0.8 ? 0 : x < 0.8 + out ? (x - 0.8) / out : 1 - (x - 0.8 - out) / back
    f.push(frame(t, pose((1 - Math.cos(Math.PI * Math.min(1, Math.max(0, k)))) / 2, x > 0.8 + out), v))
  }
  return f
}
const squat = ({ thigh = 90, shin = 30, lean = 35, late = 0 } = {}) => (s: number, back: boolean): Pose => {
  const ankle: [number, number] = [0, 0], knee = go(ankle, 0.8, shin * s), hip = go(knee, 0.8, -thigh * s)
  return both({ 27: ankle, 25: knee, 23: hip, 11: go(hip, 1, lean * s + (back ? late * Math.sin(Math.PI * s) : 0)) })
}
const front = ({ gap = 1.1, tilt = 0 } = {}) => (s: number): Pose => {
  const h = 1.6 - 0.8 * s, w = 0.35 * (1 + (gap - 1) * s)
  return { 27: [0.35, 0], 28: [-0.35, 0], 25: [w, -0.8 + 0.15 * s], 26: [-w, -0.8 + 0.15 * s], 23: [0.2, -h + tilt * s], 24: [-0.2, -h], 11: [0.35, -h - 1], 12: [-0.35, -h - 1] }
}
const curl = ({ top = 45, bottom = 170, drift = 5, swing = 3 } = {}) => (s: number): Pose => {
  const hip: [number, number] = [0, 0], sh = go(hip, 1, -swing * s), upper = 180 - drift * s, elbow = go(sh, 0.6, upper), wrist = go(elbow, 0.5, upper - (180 - (bottom + (top - bottom) * s)))
  return both({ 23: hip, 11: sh, 13: elbow, 15: wrist })
}
const pushup = ({ deep = 85, lock = 172, sag = 0 } = {}) => (s: number): Pose => {
  const e = lock + (deep - lock) * s, reach = Math.sqrt(0.36 + 0.36 - 2 * 0.36 * Math.cos(rad(e))), wrist: [number, number] = [0, 0], sh: [number, number] = [0, -reach]
  const half = Math.acos(reach / 1.2), elbow: [number, number] = [-0.6 * Math.sin(half), -0.6 * Math.cos(half)]
  const knee: [number, number] = [-1.8, -0.15], hip: [number, number] = [-1, (sh[1] + (knee[1] - sh[1]) * (1 / 1.8)) + sag]
  return both({ 15: wrist, 11: sh, 13: elbow, 23: hip, 25: knee })
}
const hinge = ({ lean = 65, knee = 20, tall = 0 } = {}) => (s: number): Pose => {
  const ankle: [number, number] = [0, 0], shin = 8 + (knee / 2) * s, kn = go(ankle, 0.8, shin), hip = go(kn, 0.8, -8 - (knee + 15) * s)
  return both({ 27: ankle, 25: kn, 23: hip, 11: go(hip, 1, tall + (lean - tall) * s) })
}
/** Bent over (`lean`) or upright, with the elbow going from `low` to `high`, as the angle of the upper arm from straight up. */
const arms = ({ lean = 50, low = 180, high = 265, swing = 0 } = {}) => (s: number): Pose => {
  const hip: [number, number] = [0, 0], sh = go(hip, 1, lean + swing * s)
  return both({ 23: hip, 11: sh, 25: go(hip, 0.8, 150), 13: go(sh, 0.6, low + (high - low) * s) })
}
const press = (o = {}) => arms({ lean: 0, low: 130, high: 10, ...o })
const raise = ({ left = 88, right = left }: { left?: number; right?: number } = {}) => (s: number): Pose => ({
  23: [0.2, 0], 24: [-0.2, 0], 11: [0.35, -1], 12: [-0.35, -1], 13: go([0.35, -1], 0.6, 170 - (170 - 180 + left) * s), 14: go([-0.35, -1], 0.6, -170 + (170 - 180 + right) * s),
})
const split = ({ thigh = 70, lean = 5 } = {}) => (s: number): Pose => {
  const hip: [number, number] = [0, -1.45 + 0.6 * s * (thigh / 70)], a = 20 + (thigh - 20) * s, front = go(hip, 0.8, 180 - a), rear = go(hip, 0.8, 190)
  return { 23: hip, 24: hip, 11: go(hip, 1, lean * s), 12: go(hip, 1, lean * s), 25: front, 27: [0.6, 0], 26: rear, 28: [-0.8, 0] }
}
const deadlift = ({ low = 70, tall = 0, late = 0 } = {}) => (s: number, back: boolean): Pose => {
  const ankle: [number, number] = [0, 0], kn = go(ankle, 0.8, 22 * s), hip = go(kn, 0.8, -70 * s)
  return both({ 27: ankle, 25: kn, 23: hip, 11: go(hip, 1, tall + (low - tall) * s + (back ? late * Math.sin(Math.PI * s) : 0)) })
}
/** On the back: how far the hips hang below the line from the shoulders to the knees. */
const bridge = ({ top = 0 } = {}) => (s: number): Pose => both({ 11: [-1, 0], 25: [0.8, -0.5], 23: [0, -0.28 + (0.33 + ((top - 0.33) * s))] })
const pushdown = ({ end = 172, drift = 4, swing = 3 } = {}) => curl({ bottom: 60, top: end, drift, swing })
const pullup = ({ top = 0.2, bottom = 1.1, swing = 0 } = {}) => (s: number): Pose => {
  const y = bottom + (top - bottom) * s, sh: [number, number] = [0, y], half = Math.sqrt(Math.max(0, 0.3025 - (y * y) / 4))
  return both({ 15: [0, 0], 13: [half, y / 2], 11: sh, 23: go(sh, 1, 180 - swing * s) })
}
const run = (f: Frame[], p: FormPlan, view: View = 'side', aim?: string) => check(f, p, view, aim)
const faults = (c: Checked) => (c.ok ? c.faults : c.why)
const PL = PLANS as Record<string, FormPlan>, { squat: S, curl: C, pushup: P } = PL

describe('good reps', () => {
  it('are counted and get no corrections', () => {
    for (const [f, p, v] of [[film(squat()), S, 'side'], [film(front()), S, 'front'], [film(curl()), C, 'side'], [film(pushup()), P, 'side']] as const) {
      const c = run(f, p, v)
      expect(c).toMatchObject({ ok: true, reps: 3, faults: [] })
      expect(countReps(f, p, v)).toBe(3)
      if (c.ok) expect(c.fine.sort()).toEqual(p.rules.filter((r) => r.view === v).map((r) => r.id).sort())
    }
  })
  it('stay fine with a shaky camera and with 1 rep or 5', () => {
    let seed = 1
    const shake = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.03
    for (const reps of [1, 5]) for (const [make, p] of [[squat(), S], [curl(), C], [pushup(), P]] as const) {
      const f = film(make, { reps }).map((x) => ({ ...x, p: x.p.map((q) => ({ ...q, x: q.x + shake(), y: q.y + shake() })) }))
      expect(run(f, p)).toMatchObject({ ok: true, reps, faults: [] })
    }
  })
})

// Our own 3D figure, filmed from the side and the front with tools/demo-clips.cjs and followed by the real body follower.
// Each picture is [seconds, then x, y and how sure for points 11 to 16 and 23 to 28].
const POINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
const track = (name: keyof typeof TRACKS): Frame[] => (TRACKS[name] as number[][]).map(([t, ...n]) => ({ t, p: Array.from({ length: 33 }, (_, i): Point => { const k = POINTS.indexOf(i) * 3; return k < 0 ? { x: 0, y: 0, v: 0 } : { x: n[k], y: n[k + 1], v: n[k + 2] } }) }))
describe('our own figure, seen by the camera', () => {
  const of = (name: string) => (name.includes('split') ? PL.split : name.includes('squat') ? S : name.includes('curl') ? C : name.includes('push-up') ? P : name.includes('pushdown') ? PL.pushdown : name.includes('pull-up') || name.includes('chin-up') ? PL.pullup : name.includes('bridge') ? PL.bridge : /(conventional|trap-bar|kb)-deadlift/.test(name) ? PL.deadlift : name.includes('deadlift') ? PL.hinge : name.includes('row') ? PL.row : name.includes('press') ? PL.press : PL.raise)
  it('gets no corrections, because its form is right', () => {
    for (const name of Object.keys(TRACKS) as (keyof typeof TRACKS)[]) expect(run(track(name), of(name), name.startsWith('front') ? 'front' : 'side'), name).toMatchObject({ ok: true, faults: [] })
  })
  it('is told to go lower when it turns around halfway', () => {
    for (const name of ['side bodyweight-squat', 'side goblet-squat', 'side barbell-back-squat'] as const) {
      const f = track(name), half = f.filter((x) => { const k = 23, h = x.p[k], n = x.p[k + 2]; return (n.y - h.y) / Math.hypot(n.x - h.x, n.y - h.y) > 0.62 }).map((x, i) => ({ ...x, t: i / 12 }))
      const c = run(half, S)
      expect(c, name).toMatchObject({ ok: true }); expect(faults(c), name).toContain('depth')
    }
  })
})

describe('good reps of the later groups', () => {
  it('no corrections', () => {
    for (const [f, p, v] of [[film(hinge()), PL.hinge, 'side'], [film(arms()), PL.row, 'side'], [film(press()), PL.press, 'side'], [film(raise({ left: 160 })), PL.press, 'front'], [film(raise()), PL.raise, 'front'], [film(split()), PL.split, 'side'], [film(deadlift()), PL.deadlift, 'side'], [film(bridge()), PL.bridge, 'side'], [film(pushdown()), PL.pushdown, 'side'], [film(pullup()), PL.pullup, 'side']] as [Frame[], FormPlan, View][]) expect(run(f, p, v)).toMatchObject({ ok: true, reps: 3, faults: [] })
  })
})

describe('mistakes', () => {
  // every rule in the data has a rep here that breaks it
  const BROKEN: Record<string, [Frame[], FormPlan, View]> = {
    'squat side lean': [film(squat({ lean: 68 })), S, 'side'], 'squat side hips': [film(squat({ lean: 40, late: 45 })), S, 'side'], 'squat side depth': [film(squat({ thigh: 55, shin: 22, lean: 25 })), S, 'side'], 'squat side fast': [film(squat(), { out: 0.35, fps: 30 }), S, 'side'],
    'squat front knees': [film(front({ gap: 0.55 })), S, 'front'], 'squat front tilt': [film(front({ tilt: 0.14 })), S, 'front'], 'squat front fast': [film(front(), { out: 0.35, fps: 30 }), S, 'front'],
    'curl side swing': [film(curl({ swing: 25 })), C, 'side'], 'curl side elbow': [film(curl({ drift: 50 })), C, 'side'], 'curl side bottom': [film(curl({ bottom: 100, top: 40 })), C, 'side'], 'curl side top': [film(curl({ top: 125 })), C, 'side'], 'curl side fast': [film(curl(), { back: 0.35, fps: 30 }), C, 'side'],
    'hinge side knees': [film(hinge({ knee: 72, lean: 50 })), PL.hinge, 'side'], 'hinge side low': [film(hinge({ lean: 26 })), PL.hinge, 'side'], 'hinge side tall': [film(hinge({ tall: 45, lean: 80 })), PL.hinge, 'side'], 'hinge side fast': [film(hinge(), { out: 0.35, fps: 30 }), PL.hinge, 'side'],
    'row side swing': [film(arms({ lean: 65, high: 285, swing: -28 })), PL.row, 'side'], 'row side bend': [film(arms({ lean: 15 })), PL.row, 'side'], 'row side high': [film(arms({ high: 235 })), PL.row, 'side'], 'row side fast': [film(arms(), { back: 0.35, fps: 30 }), PL.row, 'side'],
    'press side back': [film(press({ swing: -22 })), PL.press, 'side'], 'press front top': [film(raise({ left: 88 })), PL.press, 'front'],
    'press front even': [film(raise({ left: 170, right: 118 })), PL.press, 'front'], 'press front fast': [film(raise({ left: 160 }), { back: 0.35, fps: 30 }), PL.press, 'front'],
    'deadlift side hips': [film(deadlift({ low: 45, late: 70 })), PL.deadlift, 'side'], 'deadlift side tall': [film(deadlift({ tall: 40, low: 85 })), PL.deadlift, 'side'], 'deadlift side fast': [film(deadlift(), { out: 0.35, fps: 30 }), PL.deadlift, 'side'],
    'bridge side top': [film(bridge({ top: 0.14 })), PL.bridge, 'side'], 'bridge side fast': [film(bridge(), { back: 0.35, fps: 30 }), PL.bridge, 'side'],
    'pushdown side elbow': [film(pushdown({ drift: 50 })), PL.pushdown, 'side'], 'pushdown side swing': [film(pushdown({ swing: 28 })), PL.pushdown, 'side'], 'pushdown side end': [film(pushdown({ end: 115 })), PL.pushdown, 'side'], 'pushdown side fast': [film(pushdown(), { back: 0.35, fps: 30 }), PL.pushdown, 'side'],
    'pullup side swing': [film(pullup({ swing: 38 })), PL.pullup, 'side'], 'pullup side top': [film(pullup({ top: 0.6 })), PL.pullup, 'side'], 'pullup side bottom': [film(pullup({ bottom: 0.55, top: 0.1 })), PL.pullup, 'side'], 'pullup side fast': [film(pullup(), { back: 0.35, fps: 30 }), PL.pullup, 'side'],
    'raise front high': [film(raise({ left: 125 })), PL.raise, 'front'], 'raise front low': [film(raise({ left: 55 })), PL.raise, 'front'], 'raise front even': [film(raise({ left: 100, right: 68 })), PL.raise, 'front'], 'raise front fast': [film(raise(), { back: 0.35, fps: 30 }), PL.raise, 'front'],
    'split side lean': [film(split({ lean: 60 })), PL.split, 'side'], 'split side depth': [film(split({ thigh: 45 })), PL.split, 'side'], 'split side fast': [film(split(), { out: 0.35, fps: 30 }), PL.split, 'side'],
    'pushup side sag': [film(pushup({ sag: 0.22 })), P, 'side'], 'pushup side pike': [film(pushup({ sag: -0.3 })), P, 'side'], 'pushup side depth': [film(pushup({ deep: 128 })), P, 'side'], 'pushup side fast': [film(pushup(), { out: 0.35, fps: 30 }), P, 'side'],
  }
  it('every rule finds its own mistake, and nothing else', () => {
    for (const [name, p] of Object.entries(PLANS)) for (const r of (p as FormPlan).rules) {
      const key = `${name} ${r.view} ${r.id}`
      expect(BROKEN, `add a rep that breaks ${key}`).toHaveProperty([key])
      expect(faults(run(...BROKEN[key])), key).toEqual([r.id])
    }
  })
  it('shows the moment and the joint', () => {
    const c = run(...BROKEN['squat side depth'])
    if (!c.ok) throw new Error('not seen')
    expect(c.when.depth.t).toBeGreaterThan(1.5); expect(c.when.depth.t).toBeLessThan(2.5)
    expect([23, 24]).toContain(c.when.depth.joint)
  })
  it('one bad rep out of three is not a habit', () => {
    const good = film(squat(), { reps: 2 }), bad = film(squat({ thigh: 55, shin: 22, lean: 25 }), { reps: 1 }).map((x) => ({ ...x, t: x.t + good.at(-1)!.t + 0.07 }))
    expect(run([...good, ...bad], S)).toMatchObject({ reps: 3, faults: [] })
  })
  it('what they asked about comes first', () => {
    const f = film(curl({ swing: 25, top: 125 }))
    expect(faults(run(f, C))).toEqual(['swing', 'top'])
    expect(faults(run(f, C, 'side', 'top'))).toEqual(['top', 'swing'])
  })
})

describe('when it can not tell, it says so', () => {
  it('nobody there, too dark, the wrong side, or no rep', () => {
    expect(faults(run([], S))).toBe('unseen')
    expect(faults(run(film(squat(), { v: 0.3 }), S))).toBe('unseen')
    expect(faults(run(film(front()), S))).toBe('side')
    expect(faults(run(film(squat()), S, 'front'))).toBe('front')
    expect(faults(run(film(() => squat()(0, false)), S))).toBe('norep')
  })
  it('walking up to the phone is not a rep', () => {
    const walk = film(squat({ thigh: 40, shin: 25, lean: 5 })).map((f) => ({ ...f, p: f.p.map((q) => ({ ...q, x: q.x + f.t })) }))
    expect(countReps(walk, S, 'side')).toBe(0)
  })
  it('knows when to start', () => {
    expect(ready(undefined, S, 'side')).toBe('unseen')
    expect(ready(film(squat())[0], S, 'side')).toBe('yes')
    expect(ready(film(front())[0], S, 'side')).toBe('side')
    expect(ready(film(squat())[0], S, 'front')).toBe('front')
    expect(ready(film(pushup())[0], P, 'side')).toBe('yes')
    expect(ready({ ...film(curl())[0], p: film(curl())[0].p.map((q, i) => (i >= 25 && i < 27 ? { x: 0, y: 1, v: 1 } : q)) }, P, 'side')).toBe('down')
  })
  it('finds nothing in a flat line', () => expect(findReps([170, 169, 171, 170], 35)).toEqual([]))
})

describe('the rules are complete', () => {
  it('real exercises, a source, a limit, short words, and an aim that exists', () => {
    for (const id of Object.keys(FORM_OF)) { expect(EXERCISE_BY_ID[id], id).toBeDefined(); expect(planFor(id)).toBeDefined() }
    for (const [name, plan] of Object.entries(PLANS)) {
      const p = plan as FormPlan
      for (const r of p.rules) {
        expect(SOURCES[r.from], `${name} ${r.id}`).toBeDefined()
        expect((r.over === undefined) !== (r.under === undefined), `${name} ${r.id} needs one limit`).toBe(true)
        expect(p.rep[r.view], `${name} ${r.view}`).toBeDefined()
        for (const t of [r.fix, r.why, r.good]) expect(t.length, t).toBeLessThanOrEqual(110)
        // about the movement, never about how a body looks, and never a promise
        expect(`${r.fix} ${r.why} ${r.good}`).not.toMatch(/\b(?:fat|skinny|belly|ugly|perfect|safe|injur\w*|danger\w*|weigh too)\b/i)
      }
      for (const a of p.aims) { expect(p.setup[a.view]).toBeTruthy(); if (a.rule) expect(p.rules.some((r) => r.id === a.rule && r.view === a.view), `${name} ${a.rule}`).toBe(true) }
      expect(p.aims[0].rule).toBeUndefined()
    }
    expect(planFor('constructor')).toBeUndefined()
  })
  it('only good notes are kept', () => expect(cleanForm({ a: { date: '2026-12-23', reps: 3, fix: 'depth', video: 'x' }, b: { date: 'x', reps: 1 }, c: null })).toEqual({ a: { date: '2026-12-23', reps: 3, fix: 'depth' } }))
})
