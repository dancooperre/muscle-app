import { getExercise, repUnit } from '../data/exercises'
import type { Layout } from './blocks'
import { crewOn } from './crew'
import { buildSteps, clockLeftSec, gymDone, gymSkip, pending, stepStart, type Step } from './gym'
import { nextAbove, noLoadLabel } from './loading'
import type { Draft } from './loop'
import { keyOf } from './another'
import { installInfo } from './pwa'
import type { SessionLog } from './session'
import { fmtWeight } from './units'
import type { Units } from './types'

/**
 * The next set on the lock screen, like the buttons of a music app. Android only: iPhones show no buttons on a web app's notifications.
 * When the phone is locked, gym mode sends every step that is left to public/lock-sw.js. That file shows the card and moves on after
 * each tap, without the app. The taps wait on the phone and are logged here when the app is open again.
 */
export interface LockOpt { reps: number; kg: number; /** "140 lb" */ t: string; /** "8 reps × 140 lb" */ say: string }
export interface LockStep {
  id: string
  title: string
  /** needs an answer in the app, so the card stops here */
  open?: true
  /** what they can log: the planned set first, then heavier ones (or more reps when there is no weight). One choice: Skip instead */
  opts: LockOpt[]
  /** sets with the same key keep a weight that was changed on the one before */
  same?: string
  /** seconds of rest after it */
  rest: number
}
export interface LockTap { id: string; act: 'done' | 'skip'; reps: number; kg: number; at: number }
export interface LockCard { key: string; /** when it was sent */ out: number; steps: LockStep[]; i: number; at: number; carry: Record<string, number>; restEnds: number; sound: boolean; did?: string; taps: LockTap[] }

/** How many steps heavier the button goes before it is back at the start. */
export const HEAVIER = 4

interface Ctx { units: Units; loadable: (exId: string) => number[]; draft?: Draft; sound: boolean }

function lockStep(s: SessionLog, st: Step, nth: number, x: Ctx): LockStep {
  const at = st.of > 1 && st.kind === 'set' ? `: ${st.circuit ? 'round' : 'set'} ${st.round} of ${st.of}` : ''
  const base = { id: st.id, title: `${st.name}${at}`, rest: st.after.kind === 'none' ? 0 : st.after.sec }
  const log = st.ex !== undefined ? s.exercises[st.ex] : undefined
  if (st.kind === 'timed' || !log) {
    const sec = st.seconds ?? 0, t = sec >= 60 ? `${Math.round(sec / 6) / 10} min` : `${sec} sec`
    return { ...base, opts: [{ reps: 1, kg: 0, t, say: t }] }
  }
  const list = x.loadable(log.exId), k = log.sets.length + nth, plan = log.plan[Math.min(k, log.plan.length - 1)]
  // a try at a max and a weight their plan left blank are questions for the app
  if (st.kind === 'set' && (plan?.kind === 'test' || (log.test && log.test.left === undefined && plan?.kind !== 'ramp') || (log.ask && k === 0))) return { ...base, open: true, opts: [] }
  const start = x.draft?.id === st.id ? x.draft : st.kind === 'light' || nth === 0 ? stepStart(s, st, list) : { reps: plan.reps, kg: plan.kg }
  const none = noLoadLabel(getExercise(log.exId).equipment, start.kg), unit = repUnit(log.exId) === 'sec' ? 'sec' : 'reps'
  const opt = (reps: number, kg: number): LockOpt => none
    ? { reps, kg, t: `${reps} ${unit}`, say: `${reps} ${unit}` }
    : { reps, kg, t: fmtWeight(kg, x.units), say: `${reps} ${unit} × ${fmtWeight(kg, x.units)}` }
  const opts = [opt(start.reps, start.kg)]
  if (st.kind === 'light') return { ...base, opts }
  for (let n = 1; n <= HEAVIER; n++) {
    if (none) { opts.push(opt(start.reps + n * (unit === 'sec' ? 5 : 1), start.kg)); continue }
    const up = nextAbove(list, opts[opts.length - 1].kg)
    if (up === undefined) break
    opts.push(opt(start.reps, up))
  }
  return { ...base, opts, ...(none || log.test ? {} : { same: `${st.ex}:${plan.kind ?? ''}:${plan.kg}` }) }
}

/** Everything the lock screen needs for the rest of this workout, or nothing when the app has to be open for it. */
export function cardFrom(s: SessionLog, layout: Layout, x: Ctx, now: number): LockCard | undefined {
  if (s.finishedAt || s.away || crewOn(s) || !s.layout) return undefined
  const left = pending(s, buildSteps(layout, s))
  if (!left.length) return undefined
  const seen: Record<number, number> = {}
  const steps: LockStep[] = []
  for (const st of left) {
    const nth = st.kind === 'set' && st.ex !== undefined ? (seen[st.ex] = (seen[st.ex] ?? -1) + 1) : 0
    const one = lockStep(s, st, nth, x)
    steps.push(one)
    if (one.open) break
  }
  widen(steps, x)
  const rest = s.clock && !s.pausedAt && (s.clock.kind === 'rest' || s.clock.kind === 'move') ? clockLeftSec(s.clock, now) : 0
  return { key: keyOf(s), out: now, steps, i: 0, at: 0, carry: {}, restEnds: rest > 0 ? now + rest * 1000 : 0, sound: x.sound, taps: [] }
}
/** A set must offer every weight the one before it can end on, so a changed weight can stay. */
function widen(steps: LockStep[], x: Ctx) {
  const by: Record<string, LockOpt[]> = {}
  for (const st of steps) {
    if (!st.same) continue
    const before = by[st.same]
    if (before) {
      const reps = st.opts[0].reps, unit = st.opts[0].say.includes(' sec') ? 'sec' : 'reps', all = [...new Set([...before, ...st.opts].map((o) => o.kg))].sort((a, b) => a - b)
      st.opts = all.map((kg) => ({ reps, kg, t: fmtWeight(kg, x.units), say: `${reps} ${unit} × ${fmtWeight(kg, x.units)}` }))
    }
    by[st.same] = st.opts
  }
}

/** Logs what they tapped on the lock screen, each at its own time. A step that is already done is passed over. */
export function withTaps(s: SessionLog, taps: LockTap[], now: number): SessionLog {
  if (!s.layout || s.finishedAt || !taps.length) return s
  let out: SessionLog = s
  for (const t of taps) {
    const steps = buildSteps(s.layout, out), st = pending(out, steps).find((x) => x.id === t.id)
    if (!st) continue
    out = t.act === 'skip' ? gymSkip(out, st) : gymDone(out, steps, st, { reps: t.reps, kg: t.kg }, t.at)
  }
  if (out === s) return s
  // they were there, so nobody has to ask "Still going?"
  return { ...out, away: undefined, ...(out.clock && out.clock.pausedLeft === undefined && out.clock.endsAt <= now ? { clock: undefined } : {}) }
}

// ---- the phone ---------------------------------------------------------------------------
/** `ask`: the phone still has to allow notifications. */
export type LockKind = 'on' | 'ask' | 'blocked' | 'none'
export function lockKind(): LockKind {
  if (typeof window === 'undefined' || !installInfo().android || !('Notification' in window) || !('serviceWorker' in navigator)) return 'none'
  return Notification.permission === 'granted' ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'ask'
}
/** Only from a tap, because the phone asks for permission. */
export async function allowLock(): Promise<boolean> {
  try { return (await Notification.requestPermission()) === 'granted' } catch { return false }
}

let out = false
let reading = false
let reg: ServiceWorkerRegistration | undefined
/** True while the lock screen runs the workout. Gym mode then waits, so no set is logged twice. */
export const lockHeld = (): boolean => out || reading

/** Called when the app goes out of sight. It has to be quick: the phone may stop us right after. */
export function sendCard(card: LockCard | undefined): void {
  const sw = reg?.active
  if (!card || !sw || lockKind() !== 'on') return
  try { sw.postMessage({ type: 'lock-card', card }); out = true } catch { /* gym mode goes on as before */ }
}

/** Takes the taps out of the phone's database, once. */
function take(): Promise<LockCard | undefined> {
  return new Promise((ok) => {
    const r = indexedDB.open('muscle-app-lock', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('card')
    r.onerror = () => ok(undefined)
    r.onsuccess = () => {
      const tx = r.result.transaction('card', 'readwrite'), s = tx.objectStore('card'), q = s.get('now') as IDBRequest<LockCard | undefined>
      s.delete('now')
      tx.oncomplete = () => { r.result.close(); ok(q.result) }
      tx.onabort = tx.onerror = () => { r.result.close(); ok(undefined) }
    }
  })
}
/** The app is open again: log the taps and take the card away. */
export async function takeTaps(log: (key: string, taps: LockTap[]) => void): Promise<void> {
  if (lockKind() === 'none') return
  reading = true
  try {
    const card = await Promise.race([take(), new Promise<undefined>((ok) => setTimeout(ok, 3000))])
    if (card?.taps.length) log(card.key, card.taps)
  } catch { /* nothing was tapped */ } finally { reading = false; out = false }
  // the service worker does this after any card that is still on its way, so a quick look away leaves nothing behind
  const tidy = () => { try { if (!out) reg?.active?.postMessage({ type: 'lock-gone' }) } catch { /* the next look takes it away */ } }
  if (reg) tidy()
  else void navigator.serviceWorker.ready.then((r) => { reg = r; tidy() })
}
