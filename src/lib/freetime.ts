import { partOf, windowsOf } from './traintimes'
import type { TrainTime } from './types'
import { parseYmd } from './week'

/** Busy times and free gaps, in milliseconds. */
export interface Span { start: number; end: number }
/** When a workout starts that day, and for how long. `mins` is only there when it is shorter than normal. */
export interface DaySlot { start: string; mins?: number; /** the event we made in their Google Calendar */ eventId?: string; /** what we last saved there, see eventKey */ synced?: string; /** the time is their usual one, so it follows when that changes */ usual?: true }

const MIN = 60_000
export const isTime = (t: unknown): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
export const mins = (t: string): number => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const clock = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
/** That time on that day, on this phone's clock. */
export const atTime = (date: string, t: string): number => { const d = parseYmd(date), m = mins(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60).getTime() }
export const timeText = (t: string): string => { const m = mins(t), h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }

/** The gaps between busy times. */
export function freeSpans(busy: Span[], from: number, to: number): Span[] {
  const out: Span[] = []
  let at = from
  for (const b of [...busy].sort((a, c) => a.start - c.start)) {
    if (b.end <= at) continue
    if (b.start >= to) break
    if (b.start > at) out.push({ start: at, end: b.start })
    at = Math.max(at, b.end)
  }
  if (at < to) out.push({ start: at, end: to })
  return out
}
/** The longest version of the workout that fits: all of it, 45 minutes or 30 minutes. */
export function fitLength(gap: number, full: number): number | undefined {
  return [full, 45, 30].filter((n) => n <= full).find((n) => n <= gap)
}

export interface SlotAsk { date: string; busy: Span[]; wake: string; sleep: string; prefer: string; full: number; now: number; /** the parts of the day they like, none or 'any' means every time is fine */ likes?: TrainTime[] }
interface Found { len: number; start: number; liked: boolean }
/** Every place a workout fits that day, best first: a time of day they like, then the longest version, then closest to their usual time. */
function places(a: SlotAsk, every?: number): Found[] {
  const step = 5 * MIN
  const wake = atTime(a.date, a.wake), bed = atTime(a.date, a.sleep) + (mins(a.sleep) <= mins(a.wake) ? 1440 * MIN : 0)
  const from = Math.ceil(Math.max(wake, a.now) / step) * step, midnight = atTime(a.date, '00:00') + 1440 * MIN
  if (from >= bed) return []
  const want = atTime(a.date, a.prefer)
  const parts = windowsOf(a.likes).map(([x, y]) => ({ start: atTime(a.date, clock(x)), end: y === 1440 ? midnight : atTime(a.date, clock(y)) }))
  const liked = (t: number) => !parts.length || parts.some((w) => t >= w.start && t < w.end)
  const fits = (g: Span, lo: number, hi: number, at: number): Found[] => {
    const start = Math.ceil(Math.max(g.start, lo) / step) * step, len = fitLength((g.end - start) / MIN, a.full)
    if (!len) return []
    const last = Math.min(Math.floor((g.end - len * MIN) / step) * step, hi - step)
    if (last < start) return []
    const t = Math.min(Math.max(at, start), last)
    return [{ len, start: t, liked: liked(t) }]
  }
  const all = freeSpans(a.busy, from, bed).flatMap((g) => [{ start: g.start, end: midnight }, ...parts].flatMap((w) => {
    const out = fits(g, w.start, w.end, want)
    if (every) for (let t = Math.ceil(Math.max(g.start, w.start) / (every * MIN)) * every * MIN; t < Math.min(g.end, w.end); t += every * MIN) out.push(...fits({ start: t, end: g.end }, t, w.end, t))
    return out
  }))
  return all.sort((x, y) => Number(y.liked) - Number(x.liked) || y.len - x.len || Math.abs(x.start - want) - Math.abs(y.start - want))
}
const toSlot = (x: Found, full: number): DaySlot => { const d = new Date(x.start); return { start: clock(d.getHours() * 60 + d.getMinutes()), ...(x.len < full ? { mins: x.len } : {}) } }
/** The best time to train that day: at a time they like, the longest workout that fits, as close as possible to their usual time. */
export function findSlot(a: SlotAsk): DaySlot | undefined {
  const best = places(a)[0]
  return best && toSlot(best, a.full)
}
/**
 * A few free times to choose from, in order of the clock. The best one is always there. The others are at least an hour apart,
 * from other parts of the day first. Times they do not like are only offered when nothing else is free.
 */
export function findSlots(a: SlotAsk, max = 3): DaySlot[] {
  const all = places(a, 30), best = places(a)[0]
  if (!best) return []
  const list = all.filter((x) => x.liked === best.liked), out = [best], part = (x: Found) => partOf(toSlot(x, a.full).start)
  const add = (l: Found[]) => { for (const x of l) if (out.length < max && out.every((o) => Math.abs(o.start - x.start) >= 60 * MIN)) out.push(x) }
  for (const x of list) if (out.every((o) => part(o) !== part(x)) && (part(x) !== 'night' || a.likes?.includes('night'))) add([x])
  add(list)
  return out.sort((x, y) => x.start - y.start).map((x) => toSlot(x, a.full))
}
export const slotSpan = (date: string, s: DaySlot, full: number): Span => { const start = atTime(date, s.start); return { start, end: start + (s.mins ?? full) * MIN } }
export const clashes = (x: Span, busy: Span[]): boolean => busy.some((b) => b.start < x.end && b.end > x.start)

/** A time for every workout of the week. Days without a gap are listed, so the screen can say so. */
export function proposeWeek(dates: string[], a: Omit<SlotAsk, 'date'>): { slots: Record<string, DaySlot>; full: string[] } {
  const slots: Record<string, DaySlot> = {}, full: string[] = []
  for (const date of dates) { const s = findSlot({ ...a, date }); if (s) slots[date] = s; else full.push(date) }
  return { slots, full }
}
